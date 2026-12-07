import Foundation
import Testing
@testable import Backword

@MainActor
@Suite("Deduce rounds")
struct SixfoldViewModelTests {
    @Test("Deduce has a Home card status before the first puzzle loads")
    func homeStatusBeforePuzzleLoads() {
        let model = DeduceDayViewModel()

        #expect(model.puzzle == nil)
        #expect(model.homeStatus(for: nil) == "Loading puzzle…")
        #expect(model.homeStatus(for: UUID()) == "Loading puzzle…")
    }

    @Test("Exact matches reserve duplicate letters before elsewhere matches")
    func scoresDuplicates() {
        let guess = SixfoldGuess(word: "TELLER", answer: "LETTER")

        #expect(guess.feedback == [.elsewhere, .rightPlace, .elsewhere, .noMatch, .rightPlace, .rightPlace])
        #expect(SixfoldGuess(word: "EELLED", answer: "LETTER").feedback ==
            [.noMatch, .rightPlace, .elsewhere, .noMatch, .rightPlace, .noMatch])
    }

    @Test("Keys keep their strongest feedback and improve when a letter is placed exactly")
    func keyboardKeepsBestFeedback() {
        let model = SixfoldViewModel(isValidWord: { ["TELLER", "STREAM"].contains($0) })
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
        #expect(model.result == "You found LETTER in 3 guesses.")
    }

    @Test("Invalid and duplicate guesses preserve the draft and do not consume attempts")
    func rejectsWithoutChargingAttempt() {
        let model = SixfoldViewModel(isValidWord: { $0 == "TELLER" })
        model.nextPuzzle()
        model.enterLetter("t")
        model.enterLetter("👋")
        model.enterLetter("EL")
        model.submitGuess()
        #expect(model.draft == "T")
        #expect(model.message == "Enter six letters.")
        #expect(model.guesses.isEmpty)
        model.deleteLetter()
        #expect(model.message == nil)

        submit("ZZZZZY", to: model)
        #expect(model.message == "That word is outside the practice dictionary.")
        #expect(model.draft == "ZZZZZY")
        #expect(model.guesses.isEmpty)
        for _ in model.draft { model.deleteLetter() }

        for letter in "TELLERR" { model.enterLetter(String(letter)) }
        #expect(model.draft == "TELLER")
        #expect(model.canSubmit)
        model.submitGuess()
        #expect(model.draft.isEmpty)
        #expect(model.message == nil)
        submit("TELLER", to: model)
        #expect(model.message == "You’ve already tried that word.")
        #expect(model.draft == "TELLER")
        #expect(model.guesses.map(\.word) == ["TELLER"])
    }

    @Test("Six misses end the round, and the next puzzle clears its state")
    func losesAfterSixGuesses() {
        let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]
        let model = SixfoldViewModel(isValidWord: { misses.contains($0) })
        for word in misses.dropLast() {
            submit(word, to: model)
            #expect(model.outcome == .playing)
        }
        let lastMiss = submit("FAMILY", to: model)
        #expect(lastMiss == nil)
        #expect(model.outcome == .lost)
        #expect(model.result == "The word was LETTER.")
        let afterLoss = submit("LETTER", to: model)
        #expect(afterLoss == nil)
        #expect(model.guesses.count == 6)

        model.nextPuzzle()
        #expect(model.outcome == .playing)
        #expect(model.guesses.isEmpty)
        #expect(model.keyboardFeedback.isEmpty)
        #expect(model.draft.isEmpty)
        #expect(model.result == nil)
        submit("PLANET", to: model)
        #expect(model.result == "You found PLANET in 1 guess.")
    }

    @Test("The sixth guess can win and the three sample answers cycle")
    func winsOnLastGuessAndCycles() {
        let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL"]
        let model = SixfoldViewModel(isValidWord: { misses.contains($0) })
        for word in misses { submit(word, to: model) }
        let winningGuess = submit("LETTER", to: model)
        #expect(winningGuess?.id == "LETTER")
        #expect(model.outcome == .won)
        #expect(model.result == "You found LETTER in 6 guesses.")

        for answer in ["PLANET", "VIOLET", "LETTER"] {
            model.nextPuzzle()
            let winningGuess = submit(answer, to: model)
            #expect(winningGuess?.id == answer)
            #expect(model.outcome == .won)
            #expect(model.result == "You found \(answer) in 1 guess.")
        }
    }

    @Test("Daily guesses restore by date, save only accepted words and cannot be replayed")
    func dailyProgress() {
        let date = "2026-12-07"
        let puzzle = DeduceDailyPuzzle(date: date, answer: "LETTER")
        let saved = DeduceProgress(date: date, guesses: ["TELLER"], updatedAt: "2026-12-07T12:00:00Z")
        var writes: [[String]] = []
        let model = SixfoldViewModel(puzzle: puzzle, progress: saved, isValidWord: { $0 == "STREAM" }) {
            writes.append($0)
        }
        #expect(model.guesses.map(\.word) == ["TELLER"])
        #expect(model.keyboardFeedback["L"] == .elsewhere)
        #expect(writes.isEmpty)

        let rejected = submit("ZZZZZZ", to: model)
        #expect(rejected == nil)
        #expect(model.message == "Not a valid word.")
        #expect(writes.isEmpty)
        for _ in model.draft { model.deleteLetter() }
        let accepted = submit("STREAM", to: model)
        #expect(accepted == nil)
        let winningGuess = submit("LETTER", to: model)
        #expect(winningGuess?.id == "LETTER")
        #expect(writes == [["TELLER", "STREAM"], ["TELLER", "STREAM", "LETTER"]])
        #expect(model.result == "You found LETTER in 3 guesses.")
        model.nextPuzzle()
        #expect(model.outcome == .won)
    }

    @Test("A restored daily win cannot request another winning reveal")
    func restoredWinIsAlreadyComplete() {
        let date = "2026-12-07"
        let puzzle = DeduceDailyPuzzle(date: date, answer: "LETTER")
        let saved = DeduceProgress(date: date, guesses: ["TELLER", "LETTER"], updatedAt: "2026-12-07T12:00:00Z")
        let model = SixfoldViewModel(puzzle: puzzle, progress: saved) { _ in
            Issue.record("Restored guesses must not be re-submitted")
        }

        #expect(model.outcome == .won)
        let winningGuess = model.submitGuess()
        #expect(winningGuess == nil)
        #expect(model.guesses.map(\.word) == ["TELLER", "LETTER"])
    }

    @Test("Late sync only restores the current daily puzzle before the player enters letters")
    func dailyRestoreScope() {
        let date = "2026-12-08"
        let puzzle = DeduceDailyPuzzle(date: date, answer: "PLANET")
        let model = SixfoldViewModel(puzzle: puzzle, progress: nil, isValidWord: { _ in true }) { _ in }
        model.restore(DeduceProgress(date: "2026-12-07", guesses: ["LETTER"], updatedAt: "2026-12-07T12:00:00Z"))
        model.restore(DeduceProgress(date: date, guesses: ["CANDLE", "CANDLE"], updatedAt: "2026-12-08T10:00:00Z"))
        #expect(model.guesses.isEmpty)
        model.restore(DeduceProgress(date: date, guesses: ["CANDLE"], updatedAt: "2026-12-08T10:00:00Z"))
        #expect(model.guesses.map(\.word) == ["CANDLE"])
        model.enterLetter("P")
        model.restore(DeduceProgress(date: date, guesses: ["PLANET"], updatedAt: "2026-12-08T12:00:00Z"))
        #expect(model.outcome == .playing)
        #expect(model.draft == "P")
    }

    @discardableResult
    private func submit(_ word: String, to model: SixfoldViewModel) -> SixfoldGuess? {
        for letter in word { model.enterLetter(String(letter)) }
        return model.submitGuess()
    }
}
