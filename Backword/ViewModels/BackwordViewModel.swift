import SwiftUI

enum BackwordInfoMessage: Hashable {
    case stuck
    case giveUp
    case bonusLetter
}

@MainActor
final class BackwordViewModel: ObservableObject {

    static let guessPrompt = "Guess the six-letter word in five tries"

    let word: BackwordWord
    private(set) var stats: BackwordStats

    @Published var progress: BackwordProgress
    @Published var clueRevealed: Bool
    @Published var currentInput: String = ""
    @Published private(set) var newlyRevealedIndices: Set<Int> = []
    @Published private var showsBonusMessage = false
    @Published var inputError: Bool = false
    @Published var invalidWordMessage: String? = nil
    @Published private(set) var isDetailedExplainerVisible = false
    @Published private(set) var mode: BackwordMode

    private let settings: AppSettings
    private let haptics: HapticsPlaying
    private let pause: @MainActor (Duration) async throws -> Void
    private var explainerTask: Task<Void, Never>?
    private var giveUpReminderTask: Task<Void, Never>?
    private var bonusMessageTask: Task<Void, Never>?
    private var revealAnimationTask: Task<Void, Never>?
    private var hasEditedProgress = false
    @Published private(set) var showsGiveUpReminder = false
    private static let giveUpReminderDelay: Duration = .seconds(60)
    private static let infoMessageDuration: Duration = .seconds(6)

    convenience init(
        word: BackwordWord,
        settings: AppSettings = .shared,
        haptics: HapticsPlaying = HapticsEngine()
    ) {
        let progress = BackwordProgress.load(date: word.date) ?? BackwordProgress(date: word.date)
        let savedProgress = settings.hasPlayedBackwordForSevenDays ? [] : BackwordProgress.loadAll()
        self.init(
            word: word, progress: progress, settings: settings, haptics: haptics,
            savedProgress: savedProgress
        )
    }

    init(
        word: BackwordWord,
        progress: BackwordProgress,
        settings: AppSettings = .shared,
        haptics: HapticsPlaying = HapticsEngine(),
        savedProgress: [BackwordProgress] = [],
        pause: @escaping @MainActor (Duration) async throws -> Void = { try await Task.sleep(for: $0) }
    ) {
        self.word = word
        self.settings = settings
        self.haptics = haptics
        self.pause = pause
        self.mode = settings.backwordMode
        self.stats = BackwordStats.load()
        self.progress = progress
        self.clueRevealed = progress.clueRevealed
        self.didComplete = progress.isComplete

        let completedPlayDays = savedProgress.compactMap { record -> String? in
            guard !record.guesses.isEmpty, let completedAt = record.completedAt else { return nil }
            return ContentReleaseCalendar(now: completedAt).dailyDateString
        }
        settings.recordBackwordPlayDays(Set(completedPlayDays))
    }

    // MARK: - Reveal Sequence

    private struct RevealState {
        var indices: Set<Int> = []
        var bonusIndices: Set<Int> = []
    }

    private var revealState: RevealState {
        Self.replayReveals(for: progress, word: word.word, mode: mode)
    }

    private var revealedIndices: Set<Int> {
        revealState.indices
    }

    var bonusRevealedIndices: Set<Int> {
        isComplete ? [] : revealState.bonusIndices
    }

    var correctRevealedIndices: Set<Int> {
        guard !isComplete else { return [] }
        let reveals = revealState
        return reveals.indices.subtracting(reveals.bonusIndices)
    }

    /// Exposed for views that display letter cells without a full ViewModel (e.g. BackwordCard).
    static func revealedIndices(
        for progress: BackwordProgress?,
        word: String,
        mode: BackwordMode
    ) -> Set<Int> {
        guard let progress else { return [] }
        return replayReveals(for: progress, word: word, mode: mode).indices
    }

    private static func replayReveals(for progress: BackwordProgress, word: String, mode: BackwordMode) -> RevealState {
        if progress.isFailed { return RevealState(indices: Set(0..<6)) }
        let wrongGuesses = progress.guesses.dropLast(progress.isWon ? 1 : 0)
        var revealed = RevealState()
        for (index, guess) in wrongGuesses.enumerated() {
            let guessNumber = index + 1
            revealed.indices.formUnion(exactMatchIndices(guess: guess, word: word))
            if mode == .easy, (3...4).contains(guessNumber), revealed.indices.count < 3,
               let rightmostBlank = (0..<6).last(where: { !revealed.indices.contains($0) }) {
                revealed.indices.insert(rightmostBlank)
                revealed.bonusIndices.insert(rightmostBlank)
            }
        }
        return revealed
    }

    func correctlyPositionedIndices(for guess: String) -> Set<Int> {
        Self.exactMatchIndices(guess: guess, word: word.word)
    }

    private static func exactMatchIndices(guess: String, word: String) -> Set<Int> {
        let guessLetters = Array(guess.uppercased())
        let targetLetters = Array(word.uppercased())
        guard guessLetters.count == 6, targetLetters.count == 6 else { return [] }
        return Set(targetLetters.indices.filter { guessLetters[$0] == targetLetters[$0] })
    }

    // MARK: - Computed

    /// 6 elements. Non-nil where the letter is visible, nil where the user must type.
    var revealedLetters: [Character?] {
        let letters = Array(word.word)
        let revealed = revealedIndices
        return (0..<6).map { i in revealed.contains(i) ? letters[i] : nil }
    }

    /// Sorted indices of cells the user still needs to type into.
    var unrevealedIndices: [Int] {
        let revealed = revealedIndices
        return (0..<6).filter { !revealed.contains($0) }
    }

    var isComplete: Bool { progress.isComplete }
    var isWon: Bool { progress.isWon }
    var isFailed: Bool { progress.isFailed }
    var explainerBelowClue: Bool { progress.isComplete }
    var gameExplainer: String? {
        if progress.isWon { return "Solved in \(guessCount) \(guessCount == 1 ? "guess" : "guesses")..." }
        if progress.isGaveUp { return "You gave up,\nthe answer was..." }
        if progress.isFailed { return "Not this time, the answer was..." }
        if unrevealedCount == 0 { return "All letters are revealed.\nTap Submit to finish." }
        return settings.hasPlayedBackwordForSevenDays ? nil : Self.guessPrompt
    }
    var guessCount: Int { progress.guesses.count }
    var guessesForHistory: [String] {
        progress.guesses.dropLast(isWon ? 1 : 0).reversed()
    }
    var maxGuesses: Int { 5 }
    var guessesRemaining: Int { maxGuesses - guessCount }
    var shouldShowExplainerBanner: Bool {
        isExplainerEligible && isDetailedExplainerVisible && !showsGiveUpReminder
    }

    var infoMessage: BackwordInfoMessage? {
        if showsGiveUpReminder { return .giveUp }
        if showsBonusMessage { return .bonusLetter }
        return shouldShowExplainerBanner ? .stuck : nil
    }

    private var isExplainerEligible: Bool {
        progress.guesses.isEmpty && onboardingSteps.isEmpty
    }

    let explainerText = "If you're stuck, try any six-letter word"

    /// Number of cells the user types into.
    var unrevealedCount: Int { unrevealedIndices.count }
    var canSubmitGuess: Bool { !isComplete && currentInput.count == unrevealedCount }
    var didComplete = false

    var showLetterFeedback: Bool {
        settings.backwordLetterFeedback
    }

    func setMode(_ newMode: BackwordMode) {
        guard mode != newMode else { return }
        settings.backwordMode = newMode
        mode = newMode
        animateReveals([])
        if !progress.isComplete {
            currentInput = ""
        }
    }

    var automaticInstructionsPresentation: BackwordInstructionsPresentation? {
        settings.automaticBackwordInstructionsPresentation
    }

    var onboardingSteps: [BackwordOnboardingStep] {
        settings.pendingBackwordOnboardingSteps
    }

    var shouldShowInstructionsTip: Bool {
        BackwordInstructionsTipPresentation.isEligible(
            hasPendingOnboarding: !onboardingSteps.isEmpty,
            isGameComplete: isComplete
        )
    }

    var canRestoreCloudProgress: Bool { !hasEditedProgress && currentInput.isEmpty }

    @discardableResult
    func restoreCloudProgress(_ saved: BackwordProgress?) -> Bool {
        guard canRestoreCloudProgress, let saved, saved.date == word.date, saved != progress else { return false }
        progress = saved
        clueRevealed = saved.clueRevealed
        didComplete = saved.isComplete
        if !saved.guesses.isEmpty || saved.isComplete { stopExplainerCountdown() }
        if saved.isComplete { stopGiveUpReminderCountdown() }
        return true
    }

    func markInstructionsSeen(_ presentation: BackwordInstructionsPresentation) {
        settings.markBackwordInstructionsSeen(presentation)
    }

    func dismissOnboardingStep(_ step: BackwordOnboardingStep) {
        settings.dismissBackwordOnboardingStep(step)
        objectWillChange.send()
        startExplainerCountdown()
    }

    func startExplainerCountdown() {
        guard isExplainerEligible, explainerTask == nil else { return }

        explainerTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 30_000_000_000)
            guard !Task.isCancelled else { return }
            self?.markExplainerDelayElapsed()
        }
    }

    func stopExplainerCountdown() {
        explainerTask?.cancel()
        explainerTask = nil
    }

    func markExplainerDelayElapsed() {
        guard isExplainerEligible else { return }
        isDetailedExplainerVisible = true
    }

    func startGiveUpReminderCountdown() {
        stopGiveUpReminderCountdown()
        guard !progress.isComplete else { return }
        giveUpReminderTask = Task { [weak self, pause] in
            try? await pause(Self.giveUpReminderDelay)
            guard !Task.isCancelled else { return }
            self?.showGiveUpReminder()

            try? await pause(Self.infoMessageDuration)
            guard !Task.isCancelled else { return }
            self?.showsGiveUpReminder = false
            self?.giveUpReminderTask = nil
        }
    }

    func stopGiveUpReminderCountdown() {
        giveUpReminderTask?.cancel()
        giveUpReminderTask = nil
        showsGiveUpReminder = false
    }

    func showGiveUpReminder() {
        guard !progress.isComplete else { return }
        setBonusMessageVisible(false)
        showsGiveUpReminder = true
    }

    var statsIconColour: Color {
        if isFailed {
            return .red
        } else if isWon {
            return .appCorrect
        }
        return .appTextPrimary
    }

    #if DEBUG
    /// Moves the current game into a transient failed state so the failure
    /// completion experience can be exercised without changing saved progress or stats.
    func debugSimulateFailure() {
        guard !progress.isComplete else { return }

        let target = word.word.uppercased()
        let mockGuesses = ["PLANET", "STREAM", "BRIDGE", "MARKET", "SILVER", "GARDEN"]
            .filter { $0 != target }

        hasEditedProgress = true
        stopGiveUpReminderCountdown()
        animateReveals([])
        progress.guesses = Array(mockGuesses.prefix(maxGuesses))
        progress.wonFlag = false
        didComplete = true
        progress.completedAt = Date()
        haptics.play(.backwordGameLost)
    }
    #endif

    // MARK: - Give Up

    func giveUp() {
        guard !progress.isComplete else { return }

        hasEditedProgress = true
        stopExplainerCountdown()
        stopGiveUpReminderCountdown()
        currentInput = ""
        invalidWordMessage = nil
        animateReveals([])
        progress.wonFlag = false
        didComplete = true
        progress.completedAt = Date()
        progress.save()
        recordCompletion(guessCount: nil)
        logGameCompletion(outcome: .gaveUp)
        haptics.play(.backwordGameLost)
    }

    // MARK: - Submit Guess

    func submitGuess() {
        let typed = currentInput.uppercased().filter { $0.isLetter }
        guard typed.count == unrevealedCount, !progress.isComplete else {
            triggerInputError()
            return
        }
        let guess = buildGuess(from: typed)
        guard guess.count == 6 else {
            triggerInputError()
            return
        }

        let isTarget = guess == word.word.uppercased()
        if !isTarget && !wordValidator(guess) {
            triggerInvalidWord()
            return
        }

        let prevRevealed = revealedIndices
        hasEditedProgress = true
        settings.recordBackwordPlayDays([ContentReleaseCalendar().dailyDateString])
        progress.guesses.append(guess)
        if progress.guesses.count == 1 {
            BackwordAnalyticsService.shared.log(.gameStarted(game: .backword))
        }
        stopExplainerCountdown()
        stopGiveUpReminderCountdown()
        currentInput = ""

        if isTarget {
            animateReveals([])
            progress.wonFlag = true
            didComplete = true
            progress.completedAt = Date()
            progress.save()
            recordCompletion(guessCount: progress.guesses.count)
            logGameCompletion(outcome: .won)
            haptics.play(.backwordGameWon)
        } else if progress.guesses.count >= maxGuesses {
            animateReveals([])
            progress.wonFlag = false
            didComplete = true
            progress.completedAt = Date()
            progress.save()
            recordCompletion(guessCount: nil)
            logGameCompletion(outcome: .failed)
            haptics.play(.backwordGameLost)
        } else {
            startGiveUpReminderCountdown()
            let reveals = revealState
            let justRevealed = reveals.indices.subtracting(prevRevealed)
            let awardedBonus = !justRevealed.isDisjoint(with: reveals.bonusIndices)
            let madeCorrectLetterProgress = !correctlyPositionedIndices(for: guess).isSubset(of: prevRevealed)
            progress.save()
            haptics.play(
                madeCorrectLetterProgress
                    ? .backwordGuessProgress
                    : .backwordGuessIncorrect
            )
            animateReveals(justRevealed, showsBonusMessage: awardedBonus)
        }
    }

    func clearRevealFeedback() {
        animateReveals([])
    }

    private func animateReveals(_ indices: Set<Int>, showsBonusMessage: Bool = false) {
        revealAnimationTask?.cancel()
        newlyRevealedIndices = indices
        setBonusMessageVisible(showsBonusMessage)
        guard !indices.isEmpty else {
            revealAnimationTask = nil
            return
        }
        revealAnimationTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 800_000_000)
            guard !Task.isCancelled else { return }
            self?.newlyRevealedIndices = []
            self?.revealAnimationTask = nil
        }
    }

    private func setBonusMessageVisible(_ isVisible: Bool) {
        bonusMessageTask?.cancel()
        bonusMessageTask = nil
        showsBonusMessage = isVisible
        guard isVisible else { return }

        bonusMessageTask = Task { [weak self, pause] in
            try? await pause(Self.infoMessageDuration)
            guard !Task.isCancelled else { return }
            self?.showsBonusMessage = false
            self?.bonusMessageTask = nil
        }
    }

    private func recordCompletion(guessCount: Int?) {
        guard progress.wasCompletedOnReleaseDate, let completedAt = progress.completedAt else { return }

        stats.record(guessCount: guessCount, date: word.date)
        OverallRatingService().recordBackword(
            guessCount: guessCount,
            date: word.date,
            releaseCalendar: ContentReleaseCalendar(now: completedAt)
        )
    }

    private func logGameCompletion(outcome: BackwordAnalyticsEvent.GameOutcome) {
        BackwordAnalyticsService.shared.log(
            .gameCompleted(
                game: .backword,
                outcome: outcome,
                mode: mode,
                releaseDay: progress.wasCompletedOnReleaseDate,
                score: progress.completedScore ?? 0,
                durationSeconds: nil
            )
        )
    }

    /// Assembles the full 6-letter guess by placing typed characters into unrevealed positions
    /// and known letters into revealed positions.
    private func buildGuess(from typed: String) -> String {
        let letters = Array(word.word.uppercased())
        let revealed = revealedIndices
        let typedChars = Array(typed)
        var typedIdx = 0
        return (0..<6).map { i -> String in
            if revealed.contains(i) {
                return String(letters[i])
            } else {
                defer { typedIdx += 1 }
                return typedIdx < typedChars.count ? String(typedChars[typedIdx]) : ""
            }
        }.joined()
    }

    func revealClueHint() {
        guard !progress.clueRevealed else { return }
        hasEditedProgress = true
        progress.clueRevealed = true
        clueRevealed = true
        progress.save()
    }

    /// Returns the set of characters from `guess` that appear anywhere in the target word.
    func lettersInWord(for guess: String) -> Set<Character> {
        let targetLetters = Set(word.word.uppercased())
        return Set(guess.uppercased()).intersection(targetLetters)
    }

    // MARK: - Input Handling

    func onInputChange(_ newValue: String) {
        let filtered = newValue.uppercased().filter { $0.isLetter }
        currentInput = String(filtered.prefix(unrevealedCount))
    }

    func enterLetter(_ letter: Character) {
        guard !progress.isComplete, unrevealedCount > 0 else { return }
        haptics.play(.letterEntered)
        onInputChange(currentInput + String(letter))
    }

    func deleteLetter() {
        guard !progress.isComplete, !currentInput.isEmpty else { return }
        haptics.play(.letterEntered)
        currentInput.removeLast()
    }

    private func triggerInputError() {
        inputError = true
        Task {
            try? await Task.sleep(nanoseconds: 500_000_000)
            inputError = false
        }
    }

    private var invalidWords: Set<String> = [
        "Not a valid word",
        "Real words only",
        "Invalid word"
    ]

    private func triggerInvalidWord() {
        invalidWordMessage = invalidWords.randomElement()
        haptics.play(.backwordGuessIncorrect)
        triggerInputError()
        Task {
            try? await Task.sleep(nanoseconds: 2_000_000_000)
            invalidWordMessage = nil
        }
    }

    // Indirection for testability — tests can inject a custom validator.
    var wordValidator: (String) -> Bool = { WordValidator.isValidEnglishWord($0) }

}
