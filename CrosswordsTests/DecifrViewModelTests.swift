import Combine
import Foundation
import Testing
@testable import Backword

@MainActor
@Suite("Decifr rounds")
struct DecifrViewModelTests {
    @Test("The winning flip starts on the left and gives the last tile time to settle")
    func winningTileTiming() {
        let delays = (0..<DecifrViewModel.wordLength).map { DecifrWinReveal.startDelay(for: $0) }
        #expect(delays == [0, 110, 220, 330, 440, 550])
        #expect(DecifrWinReveal.totalMilliseconds == 910)
    }

    @Test("Decifr issue numbers follow the release calendar on both sides of the year boundary")
    func homeIssueNumber() {
        #expect(DecifrDailyPuzzle(date: "2026-12-06", answer: "LETTER").issueNumber == nil)
        #expect(DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER").issueNumber == 1)
        #expect(DecifrDailyPuzzle(date: "2026-12-12", answer: "LETTER").issueNumber == 6)
        #expect(DecifrDailyPuzzle(date: "2027-01-01", answer: "LETTER").issueNumber == 26)
        #expect(DecifrDailyPuzzle(date: "2027-02-31", answer: "LETTER").issueNumber == nil)
    }

    @Test("A restored completion exposes the answer and correct result wording",
          arguments: [["TELLER"], ["LETTER"], ["TELLER", "LETTER"],
                      ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]])
    func restoredCompletion(guesses: [String]) {
        let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
        let progress = DecifrProgress(date: puzzle.date, guesses: guesses, updatedAt: "2026-12-07T08:00:00Z")
        let model = DecifrViewModel(puzzle: puzzle, progress: progress, onSubmission: { _ in })

        let completion = model.completion
        if guesses == ["TELLER"] {
            #expect(completion == nil)
            #expect(model.subtitle == "Find the hidden word in six guesses")
        } else {
            let won = guesses.last == puzzle.answer
            #expect(completion == .init(answer: "LETTER", won: won, guessCount: guesses.count))
            #expect(completion?.title == (won ? "Solved!" : "Not this time"))
            let summary = switch guesses.count {
            case 1: "Solved in 1 guess"
            case 2: "Solved in 2 guesses"
            default: "The answer was…"
            }
            #expect(completion?.summary == summary)
            let subtitle = switch guesses.count {
            case 1: "You found LETTER in 1 guess"
            case 2: "You found LETTER in 2 guesses"
            default: "The word was LETTER."
            }
            #expect(model.subtitle == subtitle)
        }
    }

    @Test("Shared Decifr results use the dated route and include only aggregate stats", arguments: [true, false])
    func sharesCompletion(won: Bool) {
        let date = "2026-12-07"
        let result = PuzzleShareResult.decifr(
            date: date, issueNumber: 1, won: won, guessCount: won ? 3 : 6,
            stats: DecifrStats(history: [:]), rating: OverallRating(), isPro: false
        )

        #expect(result.caption.hasPrefix(won ? "I solved Decifr #1" : "I completed Decifr #1"))
        #expect(result.score == (won ? 4 : 0))
        #expect(result.primaryStat.value == (won ? "3/6" : "6/6"))
        #expect(result.shareURL.path == "/decifr/2026-12-07")
        #expect(result.timeStat == nil)
    }

    @Test("Decifr has a Home card status before the first puzzle loads")
    func homeStatusBeforePuzzleLoads() {
        let model = DecifrDayViewModel()

        #expect(model.puzzle == nil)
        #expect(model.homeStatus(for: nil) == "Loading puzzle…")
        #expect(model.homeStatus(for: UUID()) == "Loading puzzle…")
    }

    @Test("Decifr reads a saved puzzle and round from the original cache")
    func restoresOriginalCache() throws {
        let suite = "DecifrViewModelTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let date = "2026-12-07"
        defaults.set(Data(#"{"date":"2026-12-07","answer":"LETTER"}"#.utf8),
                     forKey: "intervls.deduce.v1.puzzle.\(date)")
        let saved = #"{"pending":false,"progress":{"schemaVersion":1,"date":"2026-12-07","guesses":["TELLER"],"updatedAt":"2026-12-07T08:00:00Z"}}"#
        defaults.set(Data(saved.utf8), forKey: "intervls.deduce.v1.guest.progress.\(date)")

        let service = DecifrService(defaults: defaults)
        #expect(service.cachedPuzzle(date: date)?.answer == "LETTER")
        #expect(service.cachedProgress(account: nil, date: date)?.guesses == ["TELLER"])
        #expect(service.cachedHistoryEntry(account: nil, date: date)?.guessCount == 1)
        #expect(service.cachedHistoryEntry(account: UUID(), date: date)?.guessCount == nil)

        service.saveProgress(account: nil, date: date, guesses: ["TELLER", "LETTER"])
        #expect(service.cachedHistoryEntry(account: nil, date: date)?.score == 5)
    }

    @Test("Decifr ratings round-trip using the original cache field")
    func preservesRatingCacheField() throws {
        let saved = #"{"date":"2026-12-07","dailyCrossword":0,"backword":0,"deduce":4}"#
        let score = try JSONDecoder().decode(DailyScore.self, from: Data(saved.utf8))
        #expect(score.decifr == 4)
        let encoded = try JSONEncoder().encode(score)
        let fields = try #require(JSONSerialization.jsonObject(with: encoded) as? [String: Any])
        #expect(fields["deduce"] as? Int == 4)
    }

    @Test("Archive status uses the active account's saved guesses for the selected release")
    func archiveStatusUsesDateAndAccount() throws {
        let suite = "DecifrArchiveTests-\(UUID())"
        let defaults = try #require(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let service = DecifrService(defaults: defaults)
        let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
        let player = UUID()

        func status(for account: UUID?) -> String {
            PuzzleStatus.decifrStatus(for: service.archiveHistoryEntry(account: account, puzzle: puzzle)).label
        }

        #expect(status(for: player) == "New")
        service.saveProgress(account: player, date: puzzle.date, guesses: ["TELLER"])
        #expect(status(for: player) == "In Progress")
        service.saveProgress(account: player, date: puzzle.date, guesses: ["TELLER", "LETTER"])
        #expect(status(for: player) == "Solved")
        service.saveProgress(account: nil, date: puzzle.date, guesses: ["TELLER", "STREAM", "CANDLE", "PLANET", "FOREST", "BUTTON"])
        #expect(status(for: nil) == "Failed")
        #expect(status(for: UUID()) == "New")
    }

    @Test("Exact matches reserve duplicate letters before elsewhere matches")
    func scoresDuplicates() {
        let guess = DecifrGuess(word: "TELLER", answer: "LETTER")

        #expect(guess.feedback == [.elsewhere, .rightPlace, .elsewhere, .noMatch, .rightPlace, .rightPlace])
        #expect(DecifrGuess(word: "EELLED", answer: "LETTER").feedback ==
            [.noMatch, .rightPlace, .elsewhere, .noMatch, .rightPlace, .noMatch])
    }

    @Test("The rules example uses a valid guess and shows each kind of feedback")
    func instructionsExampleMatchesGameFeedback() {
        let example = DecifrInstructionsExampleView.guess

        #expect(DecifrService.acceptsGuess(example.word))
        #expect(DecifrService.acceptsGuess(DecifrInstructionsExampleView.answer))
        #expect(example.feedback == [.rightPlace, .rightPlace, .rightPlace, .noMatch, .elsewhere, .elsewhere])
    }

    @Test("The rules scoring rows agree with the points awarded in daily play")
    func instructionsScoringMatchesDailyPoints() {
        let counts = [2, 3, 4, 5, 6, 0]
        let labels = counts.map { count in
            let points = DecifrDailyPuzzle.points(forWinningGuess: count)
            return points == 1 ? "1 pt" : "\(points) pts"
        }

        #expect(ScoringRuleView.decifrRows.map(\.1) == labels)
        #expect(DecifrDailyPuzzle.points(forWinningGuess: 1) == DecifrDailyPuzzle.points(forWinningGuess: 2))
    }

    @Test("Keys keep their strongest feedback and improve when a letter is placed exactly")
    func keyboardKeepsBestFeedback() {
        let model = DecifrViewModel(isValidWord: { ["TELLER", "STREAM"].contains($0) })
        submit("TELLER", to: model)
        #expect(model.keyboardFeedback["L"] == .elsewhere)
        #expect(model.keyboardFeedback["E"] == .rightPlace)
        #expect(model.keyboardFeedback["Q"] == nil)

        submit("STREAM", to: model)
        #expect(model.keyboardFeedback["E"] == .rightPlace)
        #expect(model.keyboardFeedback["S"] == .noMatch)

        submit("LETTER", to: model)
        #expect(model.keyboardFeedback["L"] == .rightPlace)
        #expect(model.outcome == .won)
        #expect(model.subtitle == "You found LETTER in 3 guesses")
    }

    @Test("Invalid and duplicate guesses preserve the draft and do not consume attempts")
    func rejectsWithoutChargingAttempt() {
        let model = DecifrViewModel(isValidWord: { $0 == "TELLER" })
        model.nextPuzzle()
        model.enterLetter("t")
        model.enterLetter("👋")
        model.enterLetter("EL")
        model.submitGuess()
        #expect(model.draft == "T")
        #expect(model.boardMessage == "Enter six letters.")
        #expect(model.guesses.isEmpty)
        model.deleteLetter()
        #expect(model.boardMessage == nil)

        submit("ZZZZZY", to: model)
        #expect(model.invalidWordMessage == "That word is outside the practice dictionary.")
        #expect(model.boardMessage == nil)
        #expect(model.draft == "ZZZZZY")
        #expect(model.guesses.isEmpty)
        for _ in model.draft { model.deleteLetter() }
        #expect(model.invalidWordMessage == nil)

        for letter in "TELLERR" { model.enterLetter(String(letter)) }
        #expect(model.draft == "TELLER")
        #expect(model.canSubmit)
        model.submitGuess()
        #expect(model.draft.isEmpty)
        #expect(model.boardMessage == nil)
        submit("TELLER", to: model)
        #expect(model.subtitle == "You’ve already tried that word")
        #expect(model.boardMessage == nil)
        #expect(model.invalidWordMessage == nil)
        #expect(model.draft == "TELLER")
        #expect(model.guesses.map(\.word) == ["TELLER"])
    }

    @Test("Rejected-word subtitles clear after two seconds without changing the draft",
          .timeLimit(.minutes(1)), arguments: [false, true])
    func dismissesRejectedWordSubtitle(duplicate: Bool) async {
        var pauses: [Duration] = []
        let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
        let progress = DecifrProgress(date: puzzle.date, guesses: ["TELLER"], updatedAt: "2026-12-07T08:00:00Z")
        let model = DecifrViewModel(puzzle: puzzle, progress: progress, isValidWord: { _ in false }, pause: { duration in
            pauses.append(duration)
        }) { _ in
            Issue.record("A rejected guess must not be saved")
        }
        let (changes, continuation) = AsyncStream<Void>.makeStream()
        let observation = model.objectWillChange.sink { continuation.yield() }
        defer {
            observation.cancel()
            continuation.finish()
        }

        let word = duplicate ? "TELLER" : "ZZZZZZ"
        submit(word, to: model)
        #expect(model.subtitle == (duplicate ? "You’ve already tried that word" : "Not a valid word"))
        #expect(model.boardMessage == nil)

        for await _ in changes {
            if model.subtitle == "Find the hidden word in six guesses" { break }
        }

        #expect(pauses == [.seconds(2)])
        #expect(model.subtitle == "Find the hidden word in six guesses")
        #expect(model.draft == word)
        #expect(model.guesses.map(\.word) == ["TELLER"])
    }

    @Test("Editing a repeated guess immediately restores the instructions")
    func editingDuplicateRestoresSubtitle() {
        let model = DecifrViewModel(isValidWord: { _ in true })
        submit("TELLER", to: model)
        submit("TELLER", to: model)

        #expect(model.subtitle == "You’ve already tried that word")
        #expect(model.boardMessage == nil)
        model.deleteLetter()
        #expect(model.subtitle == "Find the hidden word in six guesses")
        #expect(model.draft == "TELLE")
        #expect(model.guesses.map(\.word) == ["TELLER"])

        model.enterLetter("R")
        model.submitGuess()
        #expect(model.subtitle == "You’ve already tried that word")
        #expect(model.boardMessage == nil)
        #expect(model.guesses.map(\.word) == ["TELLER"])
    }

    @Test("Unused board rows fill the remaining attempts before and after an early win")
    func unusedBoardRows() {
        let model = DecifrViewModel(isValidWord: { $0 == "TELLER" })
        #expect(model.unusedRowCount == 5)

        model.submitGuess()
        #expect(model.unusedRowCount == 5)

        submit("TELLER", to: model)
        #expect(model.unusedRowCount == 4)

        submit("LETTER", to: model)
        #expect(model.outcome == .won)
        #expect(model.unusedRowCount == 4)

        model.nextPuzzle()
        #expect(model.unusedRowCount == 5)
    }

    @Test("Six misses end the round, and the next puzzle clears its state")
    func losesAfterSixGuesses() {
        let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]
        let model = DecifrViewModel(isValidWord: { misses.contains($0) })
        for word in misses.dropLast() {
            submit(word, to: model)
            #expect(model.outcome == .playing)
            #expect(model.unusedRowCount == 5 - model.guesses.count)
        }
        let lastMiss = submit("FAMILY", to: model)
        #expect(lastMiss == nil)
        #expect(model.outcome == .lost)
        #expect(model.subtitle == "The word was LETTER.")
        let afterLoss = submit("LETTER", to: model)
        #expect(afterLoss == nil)
        #expect(model.guesses.count == 6)
        #expect(model.unusedRowCount == 0)

        model.nextPuzzle()
        #expect(model.outcome == .playing)
        #expect(model.guesses.isEmpty)
        #expect(model.keyboardFeedback.isEmpty)
        #expect(model.draft.isEmpty)
        #expect(model.subtitle == "Find the hidden word in six guesses")
        submit("PLANET", to: model)
        #expect(model.subtitle == "You found PLANET in 1 guess")
    }

    @Test("The sixth guess can win and the three sample answers cycle")
    func winsOnLastGuessAndCycles() {
        let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL"]
        let model = DecifrViewModel(isValidWord: { misses.contains($0) })
        for word in misses { submit(word, to: model) }
        let winningGuess = submit("LETTER", to: model)
        #expect(winningGuess?.id == "LETTER")
        #expect(model.outcome == .won)
        #expect(model.subtitle == "You found LETTER in 6 guesses")
        #expect(model.dailyScore == nil)

        for answer in ["PLANET", "VIOLET", "LETTER"] {
            model.nextPuzzle()
            let winningGuess = submit(answer, to: model)
            #expect(winningGuess?.id == answer)
            #expect(model.outcome == .won)
            #expect(model.subtitle == "You found \(answer) in 1 guess")
        }
    }

    @Test("Daily guesses restore by date, save only accepted words and cannot be replayed")
    func dailyProgress() {
        let date = "2026-12-07"
        let puzzle = DecifrDailyPuzzle(date: date, answer: "LETTER")
        let saved = DecifrProgress(date: date, guesses: ["TELLER"], updatedAt: "2026-12-07T12:00:00Z")
        var writes: [[String]] = []
        let model = DecifrViewModel(puzzle: puzzle, progress: saved, isValidWord: { $0 == "STREAM" }) {
            writes.append($0)
        }
        #expect(model.guesses.map(\.word) == ["TELLER"])
        #expect(model.keyboardFeedback["L"] == .elsewhere)
        #expect(writes.isEmpty)
        #expect(model.dailyScore == nil)

        let rejected = submit("ZZZZZZ", to: model)
        #expect(rejected == nil)
        #expect(model.invalidWordMessage == "Not a valid word")
        #expect(model.boardMessage == nil)
        #expect(writes.isEmpty)
        for _ in model.draft { model.deleteLetter() }
        let accepted = submit("STREAM", to: model)
        #expect(accepted == nil)
        let winningGuess = submit("LETTER", to: model)
        #expect(winningGuess?.id == "LETTER")
        #expect(writes == [["TELLER", "STREAM"], ["TELLER", "STREAM", "LETTER"]])
        #expect(model.subtitle == "You found LETTER in 3 guesses")
        #expect(model.dailyScore == 4)
        model.nextPuzzle()
        #expect(model.outcome == .won)
    }

    @Test("A restored daily win cannot request another winning reveal")
    func restoredWinIsAlreadyComplete() {
        let date = "2026-12-07"
        let puzzle = DecifrDailyPuzzle(date: date, answer: "LETTER")
        let saved = DecifrProgress(date: date, guesses: ["TELLER", "LETTER"], updatedAt: "2026-12-07T12:00:00Z")
        let model = DecifrViewModel(puzzle: puzzle, progress: saved) { _ in
            Issue.record("Restored guesses must not be re-submitted")
        }

        #expect(model.outcome == .won)
        #expect(model.dailyScore == 5)
        let winningGuess = model.submitGuess()
        #expect(winningGuess == nil)
        #expect(model.guesses.map(\.word) == ["TELLER", "LETTER"])
    }

    @Test("Only completed practice rounds offer Next puzzle", arguments: [true, false])
    func nextPuzzleAction(won: Bool) {
        let guesses = won ? ["LETTER"] : ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]
        let practice = DecifrViewModel(isValidWord: { guesses.contains($0) })
        let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
        let daily = DecifrViewModel(puzzle: puzzle, progress: nil, isValidWord: { guesses.contains($0) }) { _ in }

        #expect(!practice.canStartNextPuzzle)
        #expect(!daily.canStartNextPuzzle)
        for guess in guesses {
            submit(guess, to: practice)
            submit(guess, to: daily)
        }

        #expect(practice.canStartNextPuzzle)
        #expect(!daily.canStartNextPuzzle)
        #expect(daily.dailyScore == (won ? 5 : 0))

        practice.nextPuzzle()
        #expect(!practice.canStartNextPuzzle)
    }

    @Test("All daily solves earn the matching score", arguments: [5, 5, 4, 3, 2, 1].enumerated().map { [$0.offset + 1, $0.element] })
    func scoresByGuessCount(testCase: [Int]) {
        let count = testCase[0]
        let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
        let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL"]
        let guesses = Array(misses.prefix(count - 1)) + [puzzle.answer]
        let progress = DecifrProgress(date: puzzle.date, guesses: guesses, updatedAt: "2026-12-07T12:00:00Z")
        #expect(progress.score(for: puzzle) == testCase[1])
        let model = DecifrViewModel(puzzle: puzzle, progress: progress) { _ in }
        #expect(model.dailyScore == testCase[1])
    }

    @Test("Today's loss resets a streak, and an unfinished or unplayed day keeps yesterday's wins")
    func dailyStreak() throws {
        let now = try #require(ISO8601DateFormatter().date(from: "2026-12-07T12:00:00Z"))
        let release = ContentReleaseCalendar(now: now, timeZone: .gmt)
        var history = [
            "2026-12-04": DecifrHistoryEntry(date: "2026-12-04", score: 5),
            "2026-12-06": DecifrHistoryEntry(date: "2026-12-06", score: 1),
            "2026-12-07": DecifrHistoryEntry(date: "2026-12-07")
        ]
        #expect(DecifrHistoryEntry.currentStreak(in: history, release: release) == 1)
        history["2026-12-07"]?.score = 0
        #expect(DecifrHistoryEntry.currentStreak(in: history, release: release) == 0)
        history["2026-12-07"]?.mergeLocalProgress(score: 3, guessCount: 4, updatedAt: 2)
        #expect(DecifrHistoryEntry.currentStreak(in: history, release: release) == 2)
        history["2026-12-07"]?.mergeLocalProgress(score: 5, guessCount: 2, updatedAt: 1)
        #expect(history["2026-12-07"]?.score == 3)
        history["2026-12-07"]?.mergeLocalProgress(score: 0, guessCount: 6, updatedAt: 3)
        #expect(history["2026-12-07"]?.score == 3)
    }

    @Test("Decifr stats show actual guesses, include losses, and separate lifetime stats from the rolling score")
    func decifrStatsHistory() throws {
        let now = try #require(ISO8601DateFormatter().date(from: "2026-12-07T12:00:00Z"))
        let release = ContentReleaseCalendar(now: now, timeZone: .gmt)
        let entries = [
            DecifrHistoryEntry(date: "2026-12-07", guessCount: 3),
            DecifrHistoryEntry(date: "2026-12-06", score: 5, guessCount: 2),
            DecifrHistoryEntry(date: "2026-12-05", score: 1, guessCount: 6),
            DecifrHistoryEntry(date: "2026-12-04", score: 0, guessCount: 6),
            DecifrHistoryEntry(date: "2026-11-11", score: 5, guessCount: 1)
        ]
        let stats = DecifrStats(history: Dictionary(uniqueKeysWithValues: entries.map { ($0.date, $0) }), release: release)
        #expect(stats.rows.count == 14)
        #expect(stats.rows.prefix(5).map(\.outcome) == [.inProgress, .solved, .solved, .failed, .unplayed])
        #expect(stats.rows.prefix(5).map(\.guessCount) == [3, 2, 6, 6, nil])
        #expect(stats.rollingScore == 6)
        #expect(stats.guessDistribution == [1: 1, 2: 1, 6: 1])
        #expect(stats.currentStreak == 2)
        #expect(stats.longestStreak == 2)
        #expect(stats.gamesWon == 3)
        #expect(stats.winRate == 75)
    }

    @Test("Overall rating counts points and possible points only for Decifr releases in the window")
    func dailyRating() throws {
        let release = ContentReleaseCalendar()
        let today = release.dailyDateString
        let yesterday = try #require(release.dailyDateString(offsetByDays: -1))
        let old = try #require(release.dailyDateString(offsetByDays: -14))
        let future = try #require(release.dailyDateString(offsetByDays: 1))
        var rating = OverallRating()
        let base = rating.maxPoints(isPro: false, firstAnagramRelease: nil)
        rating.applyDecifrHistory([
            today: DecifrHistoryEntry(date: today, score: 4),
            yesterday: DecifrHistoryEntry(date: yesterday),
            old: DecifrHistoryEntry(date: old, score: 5),
            future: DecifrHistoryEntry(date: future, score: 5)
        ])
        #expect(rating.totalPoints(isPro: false) == 4)
        #expect(rating.maxPoints(isPro: false, firstAnagramRelease: nil) == base + 10)
        #expect(rating.dailyScores.first { $0.date == yesterday }?.decifr == 0)
        let restored = try JSONDecoder().decode(OverallRating.self, from: JSONEncoder().encode(rating))
        #expect(restored.totalPoints(isPro: false) == 4)
    }

    @Test("Late sync only restores the current daily puzzle before the player enters letters")
    func dailyRestoreScope() {
        let date = "2026-12-08"
        let puzzle = DecifrDailyPuzzle(date: date, answer: "PLANET")
        let model = DecifrViewModel(puzzle: puzzle, progress: nil, isValidWord: { _ in true }) { _ in }
        model.restore(DecifrProgress(date: "2026-12-07", guesses: ["LETTER"], updatedAt: "2026-12-07T12:00:00Z"))
        model.restore(DecifrProgress(date: date, guesses: ["CANDLE", "CANDLE"], updatedAt: "2026-12-08T10:00:00Z"))
        #expect(model.guesses.isEmpty)
        model.restore(DecifrProgress(date: date, guesses: ["CANDLE"], updatedAt: "2026-12-08T10:00:00Z"))
        #expect(model.guesses.map(\.word) == ["CANDLE"])
        model.enterLetter("P")
        model.restore(DecifrProgress(date: date, guesses: ["PLANET"], updatedAt: "2026-12-08T12:00:00Z"))
        #expect(model.outcome == .playing)
        #expect(model.draft == "P")
    }

    @discardableResult
    private func submit(_ word: String, to model: DecifrViewModel) -> DecifrGuess? {
        for letter in word { model.enterLetter(String(letter)) }
        return model.submitGuess()
    }
}
