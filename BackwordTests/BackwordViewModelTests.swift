import Combine
import Foundation
import Testing
@testable import Backword

private final class BackwordHapticsSpy: HapticsPlaying {
    private(set) var playedTypes: [HapticsEngine.HapticType] = []

    func play(_ type: HapticsEngine.HapticType) {
        playedTypes.append(type)
    }
}

@Suite("BackwordViewModel Tests")
@MainActor
struct BackwordViewModelTests {

    private func makeWord(_ word: String = "CASTLE") -> BackwordWord {
        BackwordWord(id: UUID().uuidString, date: "test-\(UUID().uuidString)", word: word, clue: "FORTRESS")
    }

    private func makeViewModel(
        _ word: String = "CASTLE",
        mode: BackwordMode = .normal,
        haptics: HapticsPlaying = BackwordHapticsSpy(),
        pause: @escaping @MainActor (Duration) async throws -> Void = { try await Task.sleep(for: $0) }
    ) -> BackwordViewModel {
        let word = makeWord(word)
        let settings = makeSettings(mode: mode)
        let viewModel = BackwordViewModel(
            word: word,
            progress: BackwordProgress(date: word.date),
            settings: settings,
            haptics: haptics,
            pause: pause
        )
        viewModel.wordValidator = { _ in true }
        return viewModel
    }

    private func makeSettings(mode: BackwordMode = .normal) -> AppSettings {
        let suiteName = "BackwordViewModelTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defaults.removePersistentDomain(forName: suiteName)
        let settings = AppSettings(userDefaults: defaults)
        settings.backwordMode = mode
        return settings
    }

    private func withIsolatedSettings(_ assertions: (AppSettings) -> Void) {
        let suiteName = "BackwordViewModelTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }
        assertions(AppSettings(userDefaults: defaults))
    }

    // MARK: - Initial State

    @Test("Initial state reveals no letters")
    func initialRevealedLetters() async throws {
        let vm = makeViewModel()
        let revealed = vm.revealedLetters

        #expect(revealed[0] == nil)
        #expect(revealed[1] == nil)
        #expect(revealed[2] == nil)
        #expect(revealed[3] == nil)
        #expect(revealed[4] == nil)
        #expect(revealed[5] == nil)
    }

    @Test("Initial guess count is 0")
    func initialGuessCount() async throws {
        let vm = makeViewModel()
        #expect(vm.guessCount == 0)
        #expect(vm.isComplete == false)
    }

    @Test("The game intro explains the objective and the first onboarding card explains locked letters",
          arguments: BackwordMode.allCases)
    func onboardingLetterRule(mode: BackwordMode) {
        let vm = makeViewModel(mode: mode)

        #expect(vm.gameExplainer == "Guess the six-letter word in five tries")
        #expect(vm.onboardingSteps.first == .connectedLetters)
        #expect(vm.onboardingSteps.first?.text(for: mode) == "Get a letter in the right spot and it stays locked in")
    }

    @Test("The intro disappears after the seventh distinct play day and stays hidden on reopening")
    func introExpiresAfterSevenPlayDays() {
        let suiteName = "BackwordViewModelTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }
        let settings = AppSettings(userDefaults: defaults)
        let word = makeWord()
        let progress = BackwordProgress(date: word.date)
        defer { BackwordProgress.delete(date: word.date) }

        let firstPlay = Date(timeIntervalSince1970: 1_700_000_000)
        let savedCompletions = (0..<6).map { index in
            var saved = BackwordProgress(date: "archived-\(index)")
            saved.guesses = ["CASTLE"]
            saved.wonFlag = true
            saved.completedAt = firstPlay.addingTimeInterval(Double(index) * 172_800)
            return saved
        }
        var gaveUpWithoutGuessing = BackwordProgress(date: "archived-no-guesses")
        gaveUpWithoutGuessing.completedAt = firstPlay.addingTimeInterval(86_400)
        let vm = BackwordViewModel(
            word: word, progress: progress, settings: settings, haptics: BackwordHapticsSpy(),
            savedProgress: savedCompletions + [savedCompletions[0], gaveUpWithoutGuessing]
        )

        #expect(vm.gameExplainer == "Guess the six-letter word in five tries")
        vm.wordValidator = { _ in false }
        vm.currentInput = "XXXXXX"
        vm.submitGuess()
        #expect(vm.gameExplainer == "Guess the six-letter word in five tries")

        vm.wordValidator = { _ in true }
        vm.submitGuess()
        #expect(vm.guessCount == 1)
        #expect(vm.gameExplainer == nil)

        let reopened = BackwordViewModel(
            word: word, progress: vm.progress, settings: AppSettings(userDefaults: defaults),
            haptics: BackwordHapticsSpy()
        )
        #expect(reopened.gameExplainer == nil)
        reopened.giveUp()
        #expect(reopened.gameExplainer == "You gave up,\nthe answer was...")
    }

    @Test("The first onboarding card stays until acknowledged and does not return after another guess")
    func firstOnboardingCardRequiresAcknowledgement() {
        let vm = makeViewModel()
        defer { BackwordProgress.delete(date: vm.word.date) }
        vm.currentInput = "XXXXXX"

        vm.submitGuess()

        #expect(vm.onboardingSteps.contains(.connectedLetters))
        vm.dismissOnboardingStep(.connectedLetters)
        #expect(!vm.onboardingSteps.contains(.connectedLetters))
        vm.currentInput = "YYYYYY"
        vm.submitGuess()
        #expect(vm.guessCount == 2)
        #expect(!vm.onboardingSteps.contains(.connectedLetters))
    }

    @Test("Give-up reminder resets after an accepted guess and ends with the game")
    func giveUpReminderLifecycle() {
        let vm = makeViewModel()
        defer { BackwordProgress.delete(date: vm.word.date) }
        vm.startGiveUpReminderCountdown()
        #expect(!vm.showsGiveUpReminder)
        vm.showGiveUpReminder()
        #expect(vm.showsGiveUpReminder)
        vm.currentInput = "XXXXXX"
        vm.submitGuess()
        #expect(!vm.showsGiveUpReminder)
        vm.showGiveUpReminder()
        #expect(vm.showsGiveUpReminder)
        vm.giveUp()
        #expect(!vm.showsGiveUpReminder)
        vm.showGiveUpReminder()
        #expect(!vm.showsGiveUpReminder)
    }

    @Test("Give-up reminder appears after one minute and dismisses six seconds later", .timeLimit(.minutes(1)))
    func giveUpReminderDismissesAutomatically() async {
        var pauses: [Duration] = []
        let vm = makeViewModel { duration in
            pauses.append(duration)
        }
        let (visibility, continuation) = AsyncStream<Bool>.makeStream()
        let observation = vm.$showsGiveUpReminder.removeDuplicates().dropFirst().sink {
            continuation.yield($0)
        }
        defer {
            vm.stopGiveUpReminderCountdown()
            observation.cancel()
            continuation.finish()
        }

        vm.startGiveUpReminderCountdown()
        var updates = visibility.makeAsyncIterator()
        #expect(await updates.next() == true)
        #expect(await updates.next() == false)
        #expect(pauses == [.seconds(60), .seconds(6)])
        #expect(vm.infoMessage == nil)
    }

    @Test("Explainer banner stays hidden after onboarding until the delay elapses")
    func explainerBannerWaitsAfterOnboarding() {
        let vm = makeViewModel()
        defer { vm.stopExplainerCountdown() }

        for step in vm.onboardingSteps {
            vm.dismissOnboardingStep(step)
        }

        #expect(vm.onboardingSteps.isEmpty)
        #expect(!vm.shouldShowExplainerBanner)
        vm.markExplainerDelayElapsed()
        #expect(vm.shouldShowExplainerBanner)
        #expect(vm.explainerText == "If you're stuck, try any six-letter word")
    }

    @Test("Give-up reminder replaces the stuck message")
    func giveUpReminderReplacesExplainer() {
        let word = makeWord()
        let settings = makeSettings()
        settings.markBackwordInstructionsSeen(.onboarding)
        let vm = BackwordViewModel(word: word, progress: BackwordProgress(date: word.date), settings: settings)
        #expect(vm.infoMessage == nil)
        vm.markExplainerDelayElapsed()
        #expect(vm.infoMessage == .stuck)
        vm.showGiveUpReminder()
        #expect(vm.infoMessage == .giveUp)
        vm.stopGiveUpReminderCountdown()
        #expect(vm.infoMessage == .stuck)
    }

    @Test("Explainer banner stays hidden while onboarding cards remain")
    func explainerBannerIsHiddenDuringOnboarding() {
        let vm = makeViewModel()

        vm.markExplainerDelayElapsed()

        #expect(!vm.shouldShowExplainerBanner)
        #expect(!vm.isDetailedExplainerVisible)
    }

    @Test("Explainer banner hides after the first guess")
    func explainerBannerHidesAfterFirstGuess() {
        let word = makeWord()
        let settings = makeSettings()
        settings.markBackwordInstructionsSeen(.onboarding)
        let vm = BackwordViewModel(
            word: word,
            progress: BackwordProgress(date: word.date),
            settings: settings
        )
        vm.wordValidator = { _ in true }
        vm.markExplainerDelayElapsed()
        #expect(vm.shouldShowExplainerBanner)
        vm.currentInput = "XXXXXX"

        vm.submitGuess()

        #expect(!vm.shouldShowExplainerBanner)
        vm.markExplainerDelayElapsed()
        #expect(!vm.shouldShowExplainerBanner)
    }

    @Test("Explainer gives more context after its delay")
    func explainerGivesMoreContextAfterDelay() {
        let word = makeWord()
        let settings = makeSettings()
        settings.markBackwordInstructionsSeen(.onboarding)
        let vm = BackwordViewModel(
            word: word,
            progress: BackwordProgress(date: word.date),
            settings: settings
        )

        vm.markExplainerDelayElapsed()

        #expect(vm.shouldShowExplainerBanner)
        #expect(vm.explainerText == "If you're stuck, try any six-letter word")
    }

    @Test("New player receives the three inline onboarding cards")
    func newPlayerReceivesInlineOnboarding() {
        withIsolatedSettings { settings in
            #expect(settings.pendingBackwordOnboardingSteps == [.connectedLetters, .freeReveals, .scoring])
            #expect(settings.automaticBackwordInstructionsPresentation == nil)

            let word = makeWord()
            let vm = BackwordViewModel(
                word: word,
                progress: BackwordProgress(date: word.date),
                settings: settings
            )
            #expect(vm.shouldShowInstructionsTip)
        }
    }

    @Test("Instructions tip is not eligible after game completion")
    func instructionsTipHidesAfterGameCompletion() {
        let word = makeWord()
        let settings = makeSettings()
        var progress = BackwordProgress(date: word.date)
        progress.wonFlag = true
        progress.completedAt = Date()

        let vm = BackwordViewModel(
            word: word,
            progress: progress,
            settings: settings
        )

        #expect(!vm.shouldShowInstructionsTip)
    }

    @Test("Restored completed game is marked for completion presentation")
    func restoredCompletedGameMarksCompletionPresentation() {
        let word = makeWord()
        var progress = BackwordProgress(date: word.date)
        progress.wonFlag = true
        progress.completedAt = Date()

        let vm = BackwordViewModel(
            word: word,
            progress: progress,
            settings: makeSettings()
        )

        #expect(vm.didComplete)
    }

    @Test("Dismissing an onboarding card preserves the remaining cards")
    func dismissingOnboardingCardPreservesRemainingCards() {
        withIsolatedSettings { settings in
            settings.dismissBackwordOnboardingStep(.connectedLetters)

            #expect(settings.pendingBackwordOnboardingSteps == [.freeReveals, .scoring])
            #expect(!settings.hasSeenBackwordOnboarding)
        }
    }

    @Test("Retired onboarding acknowledgements preserve the remaining cards and mode")
    func retiredOnboardingAcknowledgementsPreserveProgress() {
        let suiteName = "BackwordViewModelTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }
        defaults.set(["initialGuess", "clue", "sixGuesses", "connectedLetters"], forKey: "dismissedBackwordOnboardingSteps")
        defaults.set("normal", forKey: "backwordMode")

        let settings = AppSettings(userDefaults: defaults)

        #expect(settings.backwordMode == .normal)
        #expect(settings.pendingBackwordOnboardingSteps == [.freeReveals, .scoring])
        #expect(!settings.hasSeenBackwordOnboarding)
    }

    @Test("Players who had only a retired card left finish onboarding on load")
    func retiringFinalCardCompletesOnboarding() {
        let suiteName = "BackwordViewModelTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }
        defaults.set(["clue", "connectedLetters", "freeReveals", "scoring"], forKey: "dismissedBackwordOnboardingSteps")

        let settings = AppSettings(userDefaults: defaults)

        #expect(settings.hasSeenBackwordOnboarding)
        #expect(settings.pendingBackwordOnboardingSteps.isEmpty)
        #expect(settings.lastSeenBackwordRulesVersion == AppSettings.currentBackwordRulesVersion)
        #expect(settings.automaticBackwordInstructionsPresentation == nil)
    }

    @Test("Dismissing every onboarding card records onboarding as complete")
    func dismissingAllOnboardingCardsRecordsCompletion() {
        withIsolatedSettings { settings in
            for step in BackwordOnboardingStep.allCases {
                settings.dismissBackwordOnboardingStep(step)
            }

            #expect(settings.pendingBackwordOnboardingSteps.isEmpty)
            #expect(settings.hasSeenBackwordOnboarding)
            #expect(settings.lastSeenBackwordRulesVersion == AppSettings.currentBackwordRulesVersion)

            let word = makeWord()
            let vm = BackwordViewModel(
                word: word,
                progress: BackwordProgress(date: word.date),
                settings: settings
            )
            #expect(!vm.shouldShowInstructionsTip)
        }
    }

    @Test("Backword mode defaults to Easy and persists both values")
    func backwordModePersists() {
        let suiteName = "BackwordModeTests-\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: suiteName)!
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let settings = AppSettings(userDefaults: defaults)
        #expect(settings.backwordMode == .easy)

        settings.backwordMode = .easy
        #expect(AppSettings(userDefaults: defaults).backwordMode == .easy)

        settings.backwordMode = .normal
        #expect(AppSettings(userDefaults: defaults).backwordMode == .normal)
    }

    @Test("Dismissing onboarding records onboarding and the current rules version")
    func dismissingOnboardingRecordsCurrentRules() {
        withIsolatedSettings { settings in
            settings.markBackwordInstructionsSeen(.onboarding)

            #expect(settings.hasSeenBackwordOnboarding)
            #expect(settings.lastSeenBackwordRulesVersion == AppSettings.currentBackwordRulesVersion)
            #expect(settings.automaticBackwordInstructionsPresentation == nil)
        }
    }

    @Test("Returning player with legacy rules receives the update")
    func returningPlayerReceivesRulesUpdate() {
        withIsolatedSettings { settings in
            settings.hasSeenBackwordOnboarding = true
            settings.lastSeenBackwordRulesVersion = 4

            #expect(AppSettings.currentBackwordRulesVersion == 5)
            #expect(settings.automaticBackwordInstructionsPresentation == .rulesUpdate)
        }
    }

    @Test("Dismissing the rules update prevents it appearing again")
    func dismissingRulesUpdateRecordsCurrentVersion() {
        withIsolatedSettings { settings in
            settings.hasSeenBackwordOnboarding = true

            settings.markBackwordInstructionsSeen(.rulesUpdate)

            #expect(settings.lastSeenBackwordRulesVersion == AppSettings.currentBackwordRulesVersion)
            #expect(settings.automaticBackwordInstructionsPresentation == nil)
        }
    }

    @Test("Opening instructions manually does not change announcement state")
    func manualInstructionsDoNotChangeAnnouncementState() {
        withIsolatedSettings { settings in
            settings.hasSeenBackwordOnboarding = true
            settings.lastSeenBackwordRulesVersion = 0

            settings.markBackwordInstructionsSeen(.manual)

            #expect(settings.automaticBackwordInstructionsPresentation == .rulesUpdate)
        }
    }

    @Test("Resetting Backword onboarding clears the rules version")
    func resettingOnboardingClearsRulesVersion() {
        withIsolatedSettings { settings in
            settings.markBackwordInstructionsSeen(.onboarding)

            settings.resetBackwordOnboarding()

            #expect(settings.hasSeenBackwordOnboarding == false)
            #expect(settings.lastSeenBackwordRulesVersion == 0)
            #expect(settings.pendingBackwordOnboardingSteps == BackwordOnboardingStep.allCases)
            #expect(settings.automaticBackwordInstructionsPresentation == nil)
        }
    }

    @Test("Resetting the rules notice reproduces the returning-player update")
    func resettingRulesNoticeReplaysUpdate() {
        withIsolatedSettings { settings in
            settings.markBackwordInstructionsSeen(.onboarding)

            settings.resetBackwordRulesNotice()

            #expect(settings.hasSeenBackwordOnboarding)
            #expect(settings.lastSeenBackwordRulesVersion == 0)
            #expect(settings.automaticBackwordInstructionsPresentation == .rulesUpdate)
        }
    }

    @Test("Guess history identifies exact matches in each position")
    func guessHistoryIdentifiesExactMatches() {
        let vm = makeViewModel()

        #expect(vm.correctlyPositionedIndices(for: "xaxTLE") == [1, 3, 4, 5])
    }

    @Test("Guess history highlights matches even with a wrong ending")
    func guessHistoryHighlightsMatchesWithWrongEnding() {
        let vm = makeViewModel()

        #expect(vm.correctlyPositionedIndices(for: "CASTLY") == [0, 1, 2, 3, 4])
    }

    @Test("Misplaced letters do not count as exact matches")
    func misplacedLettersDoNotCountAsExactMatches() {
        let vm = makeViewModel()

        #expect(vm.correctlyPositionedIndices(for: "ASTLEC").isEmpty)
    }

    @Test("Guess history shows only misses, newest first, in a restored win")
    func guessHistoryShowsOnlyMissesInRestoredWin() {
        let word = makeWord()
        var progress = BackwordProgress(date: word.date)
        progress.guesses = ["BRIDGE", "PUZZLE", "CASTLE"]
        progress.wonFlag = true
        progress.completedAt = Date()

        let vm = BackwordViewModel(
            word: word,
            progress: progress,
            settings: makeSettings(mode: .normal)
        )

        #expect(vm.isComplete)
        #expect(vm.guessesForHistory == ["PUZZLE", "BRIDGE"])
    }

    @Test("Backword progress has no score before completion")
    func progressHasNoScoreBeforeCompletion() {
        var progress = BackwordProgress(date: "2026-07-09")
        progress.guesses = ["BRIDGX", "FXASXE"]

        #expect(progress.completedScore == nil)
    }

    @Test("Winning Backword progress scores from guess count")
    func winningProgressScoresFromGuessCount() {
        var progress = BackwordProgress(date: "2026-07-09")
        progress.guesses = ["BRIDGX", "FXASXE", "CASTLE"]
        progress.wonFlag = true
        progress.completedAt = Self.date("2026-07-09 12:00:00")

        #expect(progress.completedScore == 3)
    }

    @Test("Archive Backword win scores zero")
    func archiveBackwordWinScoresZero() {
        var progress = BackwordProgress(date: "2026-07-08")
        progress.guesses = ["BRIDGX", "CASTLE"]
        progress.wonFlag = true
        progress.completedAt = Self.date("2026-07-09 12:00:00")

        #expect(progress.wasCompletedOnReleaseDate == false)
        #expect(progress.completedScore == 0)
    }

    @Test("Archive Backword completion does not update player statistics")
    func archiveBackwordCompletionDoesNotUpdatePlayerStatistics() {
        let word = BackwordWord(
            id: UUID().uuidString,
            date: "2000-01-01",
            word: "CASTLE",
            clue: "FORTRESS"
        )
        let vm = BackwordViewModel(
            word: word,
            progress: BackwordProgress(date: word.date),
            haptics: BackwordHapticsSpy()
        )
        let gamesPlayedBeforeCompletion = vm.stats.gamesPlayed
        defer { BackwordProgress.delete(date: word.date) }

        vm.currentInput = "CASTLE"
        vm.submitGuess()

        #expect(vm.isWon == true)
        #expect(vm.progress.completedScore == 0)
        #expect(vm.stats.gamesPlayed == gamesPlayedBeforeCompletion)
    }

    @Test("Failed Backword progress scores zero")
    func failedProgressScoresZero() {
        var progress = BackwordProgress(date: "2026-07-09")
        progress.guesses = ["BRIDGX", "FXASXE", "MAXXXX", "PUZZLE", "CASTER"]
        progress.completedAt = Date()

        #expect(progress.completedScore == 0)
    }

    private static func date(_ string: String) -> Date {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = .current
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss"
        return formatter.date(from: string)!
    }

    @Test("Saving Backword progress posts changed date notification")
    func savingProgressPostsChangedDateNotification() {
        let date = "test-\(UUID().uuidString)"
        var receivedDate: String?
        let observer = NotificationCenter.default.addObserver(
            forName: .backwordProgressDidChange,
            object: nil,
            queue: nil
        ) { notification in
            receivedDate = notification.userInfo?[BackwordProgress.changedDateUserInfoKey] as? String
        }
        defer {
            NotificationCenter.default.removeObserver(observer)
            BackwordProgress.delete(date: date)
        }

        BackwordProgress(date: date).save()

        #expect(receivedDate == date)
    }

    // MARK: - Reveal Logic

    @Test("Separated exact matches lock in place for the next guess", arguments: BackwordMode.allCases)
    func separatedMatchesLockInPlace(mode: BackwordMode) {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel("BUNDLE", mode: mode, haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }

        vm.currentInput = "BANTER"
        #expect(vm.correctRevealedIndices.isEmpty)
        vm.submitGuess()

        #expect(vm.revealedLetters == ["B", nil, "N", nil, nil, nil])
        #expect(vm.correctRevealedIndices == [0, 2])
        #expect(vm.unrevealedIndices == [1, 3, 4, 5])
        #expect(vm.newlyRevealedIndices == [0, 2])

        vm.onInputChange("OBONX")
        #expect(vm.currentInput == "OBON")
        vm.submitGuess()

        #expect(vm.progress.guesses == ["BANTER", "BONBON"])
        #expect(vm.revealedLetters == ["B", nil, "N", nil, nil, nil])
        #expect(vm.correctRevealedIndices == [0, 2])
        #expect(vm.newlyRevealedIndices.isEmpty)
        #expect(haptics.playedTypes == [.backwordGuessProgress, .backwordGuessIncorrect])
    }

    @Test("Default mode grants a bonus on misses three and four when fewer than three letters are visible")
    func defaultModeRevealsRightmostBlankOnThirdAndFourthMisses() {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel(mode: .easy, haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }
        let expectedReveals: [[Character?]] = [
            [nil, nil, nil, nil, nil, nil],
            [nil, nil, nil, nil, nil, nil],
            [nil, nil, nil, nil, nil, "E"],
            [nil, nil, nil, nil, "L", "E"]
        ]

        let expectedNewIndices: [Set<Int>] = [[], [], [5], [4]]
        let expectedBonusIndices: [Set<Int>] = [[], [], [5], [4, 5]]
        let expectedMessages: [BackwordInfoMessage?] = [nil, nil, .bonusLetter, .bonusLetter]
        for turn in expectedReveals.indices {
            vm.currentInput = String(repeating: "X", count: vm.unrevealedCount)
            vm.submitGuess()

            #expect(vm.revealedLetters == expectedReveals[turn])
            #expect(vm.newlyRevealedIndices == expectedNewIndices[turn])
            #expect(vm.bonusRevealedIndices == expectedBonusIndices[turn])
            #expect(vm.infoMessage == expectedMessages[turn])
        }

        #expect(vm.unrevealedCount == 4)
        #expect(haptics.playedTypes == Array(repeating: .backwordGuessIncorrect, count: 4))
    }

    @Test("How to Play shows the locked-in B and the free letters on guesses three and four")
    func instructionFreeLetterExamplesMatchGameplay() {
        let vm = makeViewModel(String(BackwordRevealExamplesView.answer), mode: .easy)
        let guesses = ["MARKET", "CAMPUS", "BISHOP", "BROWSE"]
        let examples = BackwordRevealExamplesView.freeLetterExamples
        #expect(examples.map(\.guessNumber) == [3, 4])

        var previousBonusIndices: Set<Int> = []
        for example in examples {
            vm.progress.guesses = Array(guesses.prefix(example.guessNumber))

            let letters = vm.revealedLetters
            let revealedIndices = Set(letters.indices.filter { letters[$0] != nil })
            #expect(letters[0] == "B")
            #expect(revealedIndices == example.revealedIndices)
            #expect(vm.bonusRevealedIndices == example.bonusIndices)
            #expect(vm.bonusRevealedIndices.subtracting(previousBonusIndices) == [example.newLetterIndex])
            previousBonusIndices = vm.bonusRevealedIndices
        }
    }

    @Test("Two exact matches allow a bonus and the bonus counts toward the next guess's cutoff")
    func twoExactMatchesAllowBonus() {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel(mode: .easy, haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }

        for guess in ["XXXXXX", "YYYYYY", "JUNGLE"] {
            vm.currentInput = guess
            vm.submitGuess()
        }

        #expect(vm.revealedLetters == [nil, nil, nil, "T", "L", "E"])
        #expect(vm.newlyRevealedIndices == [3, 4, 5])
        #expect(vm.bonusRevealedIndices == [3])
        #expect(vm.infoMessage == .bonusLetter)
        #expect(haptics.playedTypes.last == .backwordGuessProgress)

        vm.currentInput = "XXX"
        vm.submitGuess()

        #expect(vm.guessCount == 4)
        #expect(vm.revealedLetters == [nil, nil, nil, "T", "L", "E"])
        #expect(vm.newlyRevealedIndices.isEmpty)
        #expect(vm.bonusRevealedIndices == [3])
        #expect(vm.infoMessage == nil)
    }

    @Test("Three exact matches on the third guess prevent a bonus")
    func thirdGuessMatchesCountBeforeBonus() {
        let vm = makeViewModel(mode: .easy)
        defer { BackwordProgress.delete(date: vm.word.date) }

        for guess in ["XXXXXX", "YYYYYY", "CRADLE"] {
            vm.currentInput = guess
            vm.submitGuess()
        }

        #expect(vm.guessCount == 3)
        #expect(vm.revealedLetters == ["C", nil, nil, nil, "L", "E"])
        #expect(vm.newlyRevealedIndices == [0, 4, 5])
        #expect(vm.bonusRevealedIndices.isEmpty)
        #expect(vm.infoMessage == nil)
    }

    @Test("Hard Mode never reveals a bonus letter")
    func hardModeNeverRevealsBonusLetter() {
        let vm = makeViewModel("BUNDLE", mode: .normal)
        defer { BackwordProgress.delete(date: vm.word.date) }

        for input in ["BANTER", "OBON", "ANER", "AGOR"] {
            vm.currentInput = input
            vm.submitGuess()

            #expect(vm.revealedLetters == ["B", nil, "N", nil, nil, nil])
            #expect(vm.bonusRevealedIndices.isEmpty)
            #expect(vm.infoMessage == nil)
        }

        #expect(vm.guessCount == 4)
    }

    @Test("The game and Home card apply the bonus cutoff when replaying older saved guesses")
    func savedProgressReplaysWithBonusCutoff() {
        let word = makeWord("CASTLE")
        var progress = BackwordProgress(date: word.date)
        progress.guesses = ["XXXXXX", "CXXXXE", "YYYYLE", "ZZZTLE"]

        let vm = BackwordViewModel(word: word, progress: progress, settings: makeSettings(mode: .easy))

        #expect(vm.revealedLetters == ["C", nil, nil, "T", "L", "E"])
        #expect(vm.newlyRevealedIndices.isEmpty)
        #expect(vm.bonusRevealedIndices.isEmpty)
        #expect(BackwordViewModel.revealedIndices(for: progress, word: word.word, mode: .easy) == [0, 3, 4, 5])
    }

    @Test("Restoring a game keeps its bonus markers without replaying the feedback")
    func restoredBonusesKeepTheirMarkers() {
        let word = makeWord()
        var progress = BackwordProgress(date: word.date)
        progress.guesses = ["XXXXXX", "YYYYYY", "JUNGLE", "XXXTLE"]
        let vm = BackwordViewModel(word: word, progress: progress, settings: makeSettings(mode: .easy))

        #expect(vm.bonusRevealedIndices == [3])
        #expect(vm.correctRevealedIndices == [4, 5])
        #expect(vm.newlyRevealedIndices.isEmpty)
        #expect(vm.infoMessage == nil)

        vm.setMode(.normal)

        #expect(vm.revealedLetters[3] == "T")
        #expect(vm.bonusRevealedIndices.isEmpty)
        #expect(vm.correctRevealedIndices == [3, 4, 5])
    }

    @Test("Free-letter message dismisses after six seconds while its tile stays revealed", .timeLimit(.minutes(1)))
    func bonusMessageDismissesAutomatically() async {
        var messagePauses: [Duration] = []
        let vm = makeViewModel(mode: .easy) { duration in
            if duration == .seconds(60) {
                try await Task.sleep(for: duration)
            } else {
                messagePauses.append(duration)
            }
        }
        defer {
            vm.stopGiveUpReminderCountdown()
            vm.clearRevealFeedback()
            BackwordProgress.delete(date: vm.word.date)
        }

        for guess in ["XXXXXX", "YYYYYY", "ZZZZZZ"] {
            vm.currentInput = guess
            vm.submitGuess()
        }
        #expect(vm.infoMessage == .bonusLetter)

        let (changes, continuation) = AsyncStream<Void>.makeStream()
        let observation = vm.objectWillChange.sink { continuation.yield() }
        defer {
            observation.cancel()
            continuation.finish()
        }
        for await _ in changes {
            if vm.infoMessage == nil { break }
        }

        #expect(messagePauses == [.seconds(6)])
        #expect(vm.infoMessage == nil)
        #expect(vm.bonusRevealedIndices == [5])
        #expect(vm.revealedLetters[5] == "E")
    }

    @Test("Give-up reminder replaces the bonus message and completion removes the marker")
    func bonusFeedbackLifecycle() {
        let vm = makeViewModel(mode: .easy)
        defer { BackwordProgress.delete(date: vm.word.date) }

        for guess in ["XXXXXX", "YYYYYY", "ZZZZZZ"] {
            vm.currentInput = guess
            vm.submitGuess()
        }

        #expect(vm.infoMessage == .bonusLetter)
        vm.showGiveUpReminder()
        #expect(vm.infoMessage == .giveUp)
        #expect(vm.bonusRevealedIndices == [5])
        vm.stopGiveUpReminderCountdown()
        #expect(vm.infoMessage == nil)

        vm.giveUp()
        #expect(vm.infoMessage == nil)
        #expect(vm.bonusRevealedIndices.isEmpty)
    }

    @Test("Changing mode keeps exact matches, recalculates bonuses, and clears input")
    func changingModeUpdatesActiveGame() {
        let word = makeWord("CASTLE")
        var progress = BackwordProgress(date: word.date)
        progress.guesses = ["XXXXXX", "CXXXXX", "BXXXXX", "DXXXXX"]
        let settings = makeSettings()
        let vm = BackwordViewModel(word: word, progress: progress, settings: settings)
        vm.currentInput = "AA"

        vm.setMode(.easy)

        #expect(settings.backwordMode == .easy)
        #expect(vm.mode == .easy)
        #expect(vm.currentInput.isEmpty)
        #expect(vm.revealedLetters == ["C", nil, nil, nil, "L", "E"])

        vm.currentInput = "A"
        vm.setMode(.normal)

        #expect(settings.backwordMode == .normal)
        #expect(vm.currentInput.isEmpty)
        #expect(vm.revealedLetters == ["C", nil, nil, nil, nil, nil])
    }

    // MARK: - Win Condition

    @Test("A first-guess win keeps the saved guess and hides the history row")
    func correctGuessTriggerWin() async throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel("CASTLE", haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }
        // All six letters must be typed for a first-guess win.
        vm.currentInput = "CASTLE"
        vm.submitGuess()

        #expect(vm.isComplete == true)
        #expect(vm.isWon == true)
        #expect(vm.isFailed == false)
        #expect(vm.guessCount == 1)
        #expect(vm.progress.guesses == ["CASTLE"])
        #expect(vm.guessesForHistory.isEmpty)
        #expect(vm.gameExplainer == "Solved in 1 guess...")
        #expect(vm.explainerBelowClue)
        #expect(haptics.playedTypes == [.backwordGameWon])

        let restored = BackwordViewModel(word: vm.word, settings: makeSettings())
        #expect(restored.isWon && restored.guessCount == 1)
        #expect(restored.guessesForHistory.isEmpty)
    }

    @Test("Correct guess after wrong guesses wins")
    func correctGuessAfterWrongGuesses() async throws {
        let vm = makeViewModel("CASTLE")
        defer { BackwordProgress.delete(date: vm.word.date) }
        for input in ["BATTLE", "CS"] {
            vm.currentInput = input
            vm.submitGuess()
        }

        #expect(vm.isWon == true)
        #expect(vm.isComplete == true)
        #expect(vm.progress.guesses == ["BATTLE", "CASTLE"])
        #expect(vm.guessesForHistory == ["BATTLE"])
        #expect(vm.gameExplainer == "Solved in 2 guesses...")
    }

    @Test("A fourth guess with five visible letters leaves the final blank for the player")
    func fourthGuessLeavesFinalBlank() {
        let vm = makeViewModel("CARTON", mode: .easy)
        defer { BackwordProgress.delete(date: vm.word.date) }
        for input in ["BRIDGE", "PUZZLE", "SHIELD", "CARBO"] {
            vm.currentInput = input
            vm.submitGuess()
        }

        #expect(vm.progress.guesses == ["BRIDGE", "PUZZLE", "SHIELD", "CARBON"])
        #expect(!vm.isComplete)
        #expect(!vm.canSubmitGuess)
        #expect(vm.revealedLetters == ["C", "A", "R", nil, "O", "N"])

        let haptics = BackwordHapticsSpy()
        let restored = BackwordViewModel(word: vm.word, settings: makeSettings(mode: .easy), haptics: haptics)
        #expect(!restored.canSubmitGuess)
        #expect(restored.unrevealedIndices == [3])
        #expect(restored.currentInput.isEmpty)
        restored.currentInput = "T"
        restored.submitGuess()

        #expect(restored.isWon)
        #expect(!restored.canSubmitGuess)
        #expect(restored.guessCount == 5)
        #expect(restored.progress.guesses.last == "CARTON")
        #expect(haptics.playedTypes == [.backwordGameWon])
    }

    @Test("Older guesses that collectively reveal every letter can still be submitted")
    func fullyRevealedSavedBoardCanBeSubmitted() {
        let word = makeWord("MARKET")
        var progress = BackwordProgress(date: word.date)
        progress.guesses = ["MARKER", "TARGET"]
        let vm = BackwordViewModel(word: word, progress: progress, settings: makeSettings(mode: .easy))
        defer { BackwordProgress.delete(date: word.date) }

        #expect(vm.canSubmitGuess)
        vm.submitGuess()

        #expect(vm.isWon)
        #expect(vm.progress.guesses == ["MARKER", "TARGET", "MARKET"])
    }

    // MARK: - Fail Condition

    @Test("Giving up ends the game for zero points and reveals the answer")
    func giveUpRevealsAnswer() throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel("CASTLE", haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }

        #expect(vm.gameExplainer == "Guess the six-letter word in five tries")
        #expect(!vm.explainerBelowClue)
        vm.currentInput = "CA"
        vm.giveUp()

        #expect(vm.isComplete)
        #expect(vm.isFailed)
        #expect(vm.gameExplainer == "You gave up,\nthe answer was...")
        #expect(vm.explainerBelowClue)
        #expect(!vm.isWon)
        #expect(vm.didComplete)
        #expect(vm.progress.completedScore == 0)
        #expect(vm.guessCount == 0)
        #expect(vm.currentInput.isEmpty)
        #expect(vm.revealedLetters == Array("CASTLE").map { Optional($0) })
        #expect(haptics.playedTypes == [.backwordGameLost])

        let saved = try #require(BackwordProgress.load(date: vm.word.date))
        #expect(saved.isFailed)
        #expect(saved.completedScore == 0)

        vm.giveUp()
        vm.currentInput = "CASTLE"
        vm.submitGuess()
        #expect(vm.guessCount == 0)
        #expect(haptics.playedTypes == [.backwordGameLost])
    }

    @Test("Giving up preserves guesses already made")
    func giveUpPreservesGuesses() {
        let vm = makeViewModel("CASTLE")
        defer { BackwordProgress.delete(date: vm.word.date) }
        vm.currentInput = "XXXXXX"
        vm.submitGuess()

        vm.giveUp()

        #expect(vm.guessCount == 1)
        #expect(vm.guessesForHistory == ["XXXXXX"])
        #expect(vm.revealedLetters == Array("CASTLE").map { Optional($0) })
        #expect(vm.progress.completedScore == 0)
    }

    @Test("Five wrong guesses cause failure", arguments: BackwordMode.allCases)
    func fiveWrongGuessesFail(mode: BackwordMode) {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel("CASTLE", mode: mode, haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }
        for _ in 0..<5 {
            vm.currentInput = String(repeating: "X", count: vm.unrevealedCount)
            vm.submitGuess()
        }

        #expect(vm.isFailed == true)
        #expect(vm.isWon == false)
        #expect(vm.isComplete == true)
        #expect(vm.didComplete == true)
        #expect(vm.guessCount == 5)
        #expect(!vm.canSubmitGuess)
        #expect(vm.progress.completedScore == 0)
        #expect(vm.revealedLetters == Array("CASTLE").map { Optional($0) })
        #expect(vm.gameExplainer == "Not this time, the answer was...")
        #expect(vm.explainerBelowClue)
        #expect(haptics.playedTypes == [
            .backwordGuessIncorrect,
            .backwordGuessIncorrect,
            .backwordGuessIncorrect,
            .backwordGuessIncorrect,
            .backwordGameLost
        ])
    }

    @Test("No more guesses accepted after game complete")
    func noGuessesAfterComplete() async throws {
        let vm = makeViewModel("CASTLE")
        vm.wordValidator = { _ in true }
        for _ in 0..<5 {
            vm.currentInput = String(repeating: "X", count: vm.unrevealedCount)
            vm.submitGuess()
        }
        // Game is now failed; extra submission must be rejected
        vm.currentInput = "X"
        vm.submitGuess()

        #expect(vm.guessCount == 5)
    }

    #if DEBUG
    @Test("Debug failure simulation creates a transient failed game")
    func debugFailureSimulation() {
        let vm = makeViewModel("CASTLE")

        vm.debugSimulateFailure()

        #expect(vm.isFailed == true)
        #expect(vm.isWon == false)
        #expect(vm.didComplete == true)
        #expect(vm.guessCount == vm.maxGuesses)
        #expect(vm.progress.guesses.contains("CASTLE") == false)
    }
    #endif

    // MARK: - Input Validation

    @Test("Word validation accepts US and British spellings")
    func wordValidationAcceptsUSAndBritishSpellings() {
        #expect(WordValidator.isValidEnglishWord("FAVOR"))
        #expect(WordValidator.isValidEnglishWord("SAVOR"))
        #expect(WordValidator.isValidEnglishWord("FAVOUR"))
        #expect(WordValidator.isValidEnglishWord("SAVOUR"))
    }

    @Test("Word validation rejects nonsense words")
    func wordValidationRejectsNonsenseWords() {
        #expect(!WordValidator.isValidEnglishWord("QXZJKT"))
    }

    @Test("A British spelling advances Backword progress")
    func britishSpellingGuessAdvancesProgress() {
        let word = makeWord("CASTLE")
        let vm = BackwordViewModel(
            word: word,
            progress: BackwordProgress(date: word.date),
            settings: makeSettings(),
            haptics: BackwordHapticsSpy()
        )
        defer { BackwordProgress.delete(date: word.date) }

        vm.currentInput = "SAVOUR"
        vm.submitGuess()

        #expect(vm.progress.guesses == ["SAVOUR"])
        #expect(vm.guessCount == 1)
        #expect(vm.invalidWordMessage == nil)
    }

    @Test("Input shorter than required is rejected")
    func shortInputRejected() async throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel(haptics: haptics)
        // unrevealedCount == 6; "CA" (2 chars) is too short
        vm.currentInput = "CA"
        vm.submitGuess()
        #expect(vm.guessCount == 0)
        #expect(haptics.playedTypes.isEmpty)
    }

    @Test("onInputChange filters to uppercase alpha and caps at unrevealedCount")
    func inputChangeFilters() async throws {
        let vm = makeViewModel()
        // Initial unrevealedCount == 6; "castle123!!" filtered+capped = "CASTLE"
        vm.onInputChange("castle123!!")
        #expect(vm.currentInput == "CASTLE")
    }

    @Test("onInputChange truncates to unrevealedCount characters")
    func inputChangeTruncates() async throws {
        let vm = makeViewModel()
        // Initial unrevealedCount == 6
        vm.onInputChange("ABCDEFGH")
        #expect(vm.currentInput == "ABCDEF")
    }

    @Test("Keyboard letter entry uppercases and caps at unrevealed count")
    func keyboardLetterEntryUppercasesAndCaps() async throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel(haptics: haptics)

        for letter in "castle" {
            vm.enterLetter(letter)
        }

        #expect(vm.currentInput == "CASTLE")
        #expect(haptics.playedTypes == Array(repeating: .letterEntered, count: 6))
    }

    @Test("Keyboard delete removes the last typed letter")
    func keyboardDeleteRemovesLastTypedLetter() async throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel(haptics: haptics)

        vm.onInputChange("CAST")
        vm.deleteLetter()

        #expect(vm.currentInput == "CAS")
        #expect(haptics.playedTypes == [.letterEntered])
    }

    // MARK: - Clue Hint

    @Test("Clue hint sets flag")
    func clueHintSetsFlag() async throws {
        let vm = makeViewModel()
        #expect(vm.progress.clueRevealed == false)
        vm.revealClueHint()
        #expect(vm.progress.clueRevealed == true)
    }

    @Test("Clue hint is idempotent")
    func clueHintIdempotent() async throws {
        let vm = makeViewModel()
        vm.revealClueHint()
        vm.revealClueHint()
        #expect(vm.progress.clueRevealed == true)
    }

    // MARK: - Letter Feedback

    @Test("lettersInWord returns matching characters")
    func lettersInWordReturnsMatches() async throws {
        let vm = makeViewModel("CASTLE")
        let matching = vm.lettersInWord(for: "CLOCKS")
        #expect(matching.contains("C"))
        #expect(matching.contains("L"))
        #expect(matching.contains("S"))
        #expect(!matching.contains("O"))
        #expect(!matching.contains("K"))
    }

    @Test("lettersInWord returns empty set when no matches")
    func lettersInWordNoMatches() async throws {
        let vm = makeViewModel("CASTLE")
        let matching = vm.lettersInWord(for: "BIRDY")
        #expect(matching.isEmpty)
    }

    @Test("Invalid guess preserves input without triggering the third-guess bonus")
    func invalidGuessIsRejected() async throws {
        let haptics = BackwordHapticsSpy()
        let vm = makeViewModel("CASTLE", mode: .easy, haptics: haptics)
        defer { BackwordProgress.delete(date: vm.word.date) }
        for guess in ["XXXXXX", "YYYYYY"] {
            vm.currentInput = guess
            vm.submitGuess()
        }
        vm.wordValidator = { _ in false }
        vm.currentInput = "XYZQBE"
        vm.submitGuess()

        #expect(vm.guessCount == 2)
        #expect(vm.progress.guesses == ["XXXXXX", "YYYYYY"])
        #expect(vm.currentInput == "XYZQBE")
        #expect(vm.revealedLetters == [nil, nil, nil, nil, nil, nil])
        #expect(vm.newlyRevealedIndices.isEmpty)
        #expect(vm.invalidWordMessage != nil)
        #expect(haptics.playedTypes == Array(repeating: .backwordGuessIncorrect, count: 3))
    }

    @Test("Target answer is accepted when the validator rejects it")
    func targetAnswerBypassesWordValidation() async throws {
        let vm = makeViewModel("CASTLE")
        vm.wordValidator = { _ in false }
        vm.currentInput = "CASTLE"
        vm.submitGuess()

        #expect(vm.isWon)
        #expect(vm.guessCount == 1)
    }
}
