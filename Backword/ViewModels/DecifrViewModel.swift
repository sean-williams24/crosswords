import Combine

@MainActor
final class DecifrViewModel: ObservableObject {
    enum Outcome {
        case playing, won, lost
    }

    static let wordLength = 6
    static let attemptLimit = DecifrDailyPuzzle.attemptLimit
    private static let answers = ["LETTER", "PLANET", "VIOLET"]

    @Published private(set) var draft = ""
    @Published private(set) var guesses: [DecifrGuess] = []
    @Published private(set) var message: String?

    private var answerIndex = 0
    private let isValidWord: (String) -> Bool
    private let puzzle: DecifrDailyPuzzle?
    private let onSubmission: ([String]) -> Void
    private var answer: String { puzzle?.answer ?? Self.answers[answerIndex] }
    private var hasInput = false
    var isPractice: Bool { puzzle == nil }

    init(isValidWord: @escaping (String) -> Bool = WordValidator.isValidEnglishWord) {
        self.isValidWord = isValidWord
        puzzle = nil
        onSubmission = { _ in }
    }

    init(
        puzzle: DecifrDailyPuzzle,
        progress: DecifrProgress?,
        isValidWord: ((String) -> Bool)? = nil,
        onSubmission: @escaping ([String]) -> Void
    ) {
        self.puzzle = puzzle
        self.onSubmission = onSubmission
        self.isValidWord = isValidWord ?? DecifrService.acceptsGuess
        restore(progress)
    }

    func restore(_ progress: DecifrProgress?) {
        guard !hasInput, let puzzle, let progress, progress.isValid(for: puzzle.date),
              progress.guesses != guesses.map(\.word) else { return }
        guesses = progress.guesses.map { DecifrGuess(word: $0, answer: answer) }
    }

    var outcome: Outcome {
        if guesses.last?.word == answer { return .won }
        return guesses.count == Self.attemptLimit ? .lost : .playing
    }

    var canSubmit: Bool { outcome == .playing && draft.count == Self.wordLength }

    var unusedRowCount: Int {
        Self.attemptLimit - guesses.count - (outcome == .playing ? 1 : 0)
    }

    var dailyScore: Int? {
        guard !isPractice, outcome != .playing else { return nil }
        return outcome == .won ? DecifrDailyPuzzle.points(forWinningGuess: guesses.count) : 0
    }

    var result: String? {
        switch outcome {
        case .playing: nil
        case .won where guesses.count == 1: "You found \(answer) in 1 guess."
        case .won: "You found \(answer) in \(guesses.count) guesses."
        case .lost: "The word was \(answer)."
        }
    }

    var keyboardFeedback: [Character: DecifrLetterFeedback] {
        var known: [Character: DecifrLetterFeedback] = [:]
        for guess in guesses {
            for (letter, feedback) in zip(guess.word, guess.feedback) {
                if feedback.rawValue > (known[letter]?.rawValue ?? 0) {
                    known[letter] = feedback
                }
            }
        }
        return known
    }

    func enterLetter(_ key: String) {
        let uppercase = key.uppercased()
        guard outcome == .playing, draft.count < Self.wordLength,
              uppercase.utf8.count == 1, let letter = uppercase.first, letter.isLetter else { return }
        hasInput = true
        draft.append(letter)
        message = nil
    }

    func deleteLetter() {
        guard outcome == .playing else { return }
        if !draft.isEmpty {
            hasInput = true
            draft.removeLast()
        }
        message = nil
    }

    /// Returns a newly submitted winning guess for the board's reveal.
    @discardableResult
    func submitGuess() -> DecifrGuess? {
        guard outcome == .playing else { return nil }
        guard canSubmit else {
            message = "Enter six letters."
            return nil
        }
        guard !guesses.contains(where: { $0.word == draft }) else {
            message = "You’ve already tried that word."
            return nil
        }
        let isWinning = draft == answer
        guard isWinning || ((!isPractice || Set(draft).count > 1) && isValidWord(draft)) else {
            message = isPractice ? "That word is outside the practice dictionary." : "Not a valid word."
            return nil
        }

        let guess = DecifrGuess(word: draft, answer: answer)
        guesses.append(guess)
        draft = ""
        message = nil
        onSubmission(guesses.map(\.word))
        return isWinning ? guess : nil
    }

    func nextPuzzle() {
        guard isPractice, outcome != .playing else { return }
        answerIndex = (answerIndex + 1) % Self.answers.count
        guesses = []
        draft = ""
        message = nil
    }
}
