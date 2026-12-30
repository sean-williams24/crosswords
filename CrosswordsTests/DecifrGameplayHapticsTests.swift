import Testing
@testable import Backword

@MainActor
@Suite("Decifr gameplay haptics")
struct DecifrGameplayHapticsTests {
    private let puzzle = DecifrDailyPuzzle(date: "2026-12-07", answer: "LETTER")
    private let misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]

    @Test("Letter entry and deletion play one light impact per edit", arguments: [false, true])
    func editing(daily: Bool) {
        let haptics = DecifrHapticsSpy()
        let model = makeModel(daily: daily, haptics: haptics)
        model.enterLetter("t")
        model.enterLetter("E")
        model.deleteLetter()
        #expect(model.draft == "T")
        #expect(haptics.played == Array(repeating: .letterEntered, count: 3))

        model.deleteLetter()
        haptics.played.removeAll()
        model.deleteLetter()
        for key in ["", "EL", "👋", "1", "é"] { model.enterLetter(key) }
        model.nextPuzzle()
        #expect(model.draft.isEmpty)
        #expect(haptics.played.isEmpty)

        enter("TELLER", into: model)
        haptics.played.removeAll()
        model.enterLetter("S")
        #expect(model.draft == "TELLER")
        #expect(haptics.played.isEmpty)
    }

    @Test("Accepted guesses use one stronger impact", arguments: [false, true])
    func acceptedGuess(daily: Bool) {
        let haptics = DecifrHapticsSpy()
        let model = makeModel(daily: daily, haptics: haptics)
        enter("TELLER", into: model)
        haptics.played.removeAll()
        model.submitGuess()
        #expect(model.guesses.map(\.word) == ["TELLER"])
        #expect(model.draft.isEmpty)
        #expect(model.outcome == .playing)
        #expect(haptics.played == [.backwordGuessProgress])
    }

    @Test("Rejected submissions use incorrect feedback without spending an attempt", arguments: [false, true])
    func rejectedGuesses(daily: Bool) {
        let haptics = DecifrHapticsSpy()
        let model = makeModel(daily: daily, haptics: haptics)
        model.submitGuess()
        #expect(haptics.played == [.backwordGuessIncorrect])
        #expect(model.guesses.isEmpty)

        enter("ZZZZZY", into: model)
        haptics.played.removeAll()
        model.submitGuess()
        #expect(haptics.played == [.backwordGuessIncorrect])
        #expect(model.draft == "ZZZZZY")
        #expect(model.guesses.isEmpty)

        for _ in 0..<6 { model.deleteLetter() }
        enter("TELLER", into: model)
        model.submitGuess()
        enter("TELLER", into: model)
        haptics.played.removeAll()
        model.submitGuess()
        #expect(haptics.played == [.backwordGuessIncorrect])
        #expect(model.draft == "TELLER")
        #expect(model.guesses.count == 1)
    }

    @Test("A first or final-attempt win plays only the win pattern", arguments: [false, true], [0, 5])
    func win(daily: Bool, precedingMisses: Int) {
        let haptics = DecifrHapticsSpy()
        let model = makeModel(daily: daily, haptics: haptics)
        for word in misses.prefix(precedingMisses) {
            enter(word, into: model)
            model.submitGuess()
        }
        enter("LETTER", into: model)
        haptics.played.removeAll()
        model.submitGuess()
        #expect(model.outcome == .won)
        #expect(haptics.played == [.backwordGameWon])
        expectCompletedActionsSilent(model, haptics: haptics)
    }

    @Test("A final miss plays only the loss pattern", arguments: [false, true])
    func loss(daily: Bool) {
        let haptics = DecifrHapticsSpy()
        let model = makeModel(daily: daily, haptics: haptics)
        for word in misses {
            enter(word, into: model)
            haptics.played.removeAll()
            model.submitGuess()
        }
        #expect(model.outcome == .lost)
        #expect(haptics.played == [.backwordGameLost])
        expectCompletedActionsSilent(model, haptics: haptics)
    }

    @Test("Initial and subsequent restores never replay feedback", arguments: [
        ["TELLER"], ["LETTER"], ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]
    ])
    func restoration(words: [String]) {
        let haptics = DecifrHapticsSpy()
        let progress = DecifrProgress(date: puzzle.date, guesses: words, updatedAt: "2026-12-07T08:00:00Z")
        let restored = DecifrViewModel(puzzle: puzzle, progress: progress, haptics: haptics) { _ in }
        let model = makeModel(daily: true, haptics: haptics)
        model.restore(progress)
        #expect(restored.guesses.map(\.word) == words)
        #expect(model.guesses.map(\.word) == words)
        #expect(haptics.played.isEmpty)
    }

    private func makeModel(daily: Bool, haptics: HapticsPlaying) -> DecifrViewModel {
        let validator: (String) -> Bool = { $0 != "ZZZZZY" }
        if daily {
            return DecifrViewModel(puzzle: puzzle, progress: nil, isValidWord: validator, haptics: haptics) { _ in }
        }
        return DecifrViewModel(isValidWord: validator, haptics: haptics)
    }

    private func enter(_ word: String, into model: DecifrViewModel) {
        for letter in word { model.enterLetter(String(letter)) }
    }

    private func expectCompletedActionsSilent(_ model: DecifrViewModel, haptics: DecifrHapticsSpy) {
        haptics.played.removeAll()
        let guesses = model.guesses.map(\.word)
        model.enterLetter("A")
        model.deleteLetter()
        model.submitGuess()
        #expect(model.guesses.map(\.word) == guesses)
        #expect(haptics.played.isEmpty)
        model.nextPuzzle()
        #expect(haptics.played.isEmpty)
    }
}

private final class DecifrHapticsSpy: HapticsPlaying {
    var played: [HapticsEngine.HapticType] = []

    func play(_ type: HapticsEngine.HapticType) {
        played.append(type)
    }
}
