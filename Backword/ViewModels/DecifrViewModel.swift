import Combine

@MainActor
final class DecifrViewModel: ObservableObject {
    enum Outcome {
        case playing, won, lost
    }

    struct Completion: Equatable {
        let answer: String
        let won: Bool
        let guessCount: Int

        var title: String { won ? "Solved!" : "Not this time" }

        var summary: String {
            guard won else { return "The answer was…" }
            return "Solved in \(guessCount) \(guessCount == 1 ? "guess" : "guesses")"
        }
    }

    private enum ValidationFeedback {
        case incomplete, duplicate, invalidWord
    }

    static let wordLength = 6
    static let attemptLimit = DecifrDailyPuzzle.attemptLimit
    private static let answers = ["LETTER", "PLANET", "VIOLET"]

    @Published private(set) var draft = ""
    @Published private(set) var guesses: [DecifrGuess] = []
    @Published private var validationFeedback: ValidationFeedback?

    private var answerIndex = 0
    private let isValidWord: (String) -> Bool
    private let haptics: HapticsPlaying
    private let puzzle: DecifrDailyPuzzle?
    private let onSubmission: ([String]) -> Void
    private let pause: @MainActor (Duration) async throws -> Void
    private var feedbackDismissalTask: Task<Void, Never>?
    private var answer: String { puzzle?.answer ?? Self.answers[answerIndex] }
    private var hasInput = false
    var isPractice: Bool { puzzle == nil }

    init(
        isValidWord: @escaping (String) -> Bool = WordValidator.isValidEnglishWord,
        haptics: HapticsPlaying = HapticsEngine(),
        pause: @escaping @MainActor (Duration) async throws -> Void = { try await Task.sleep(for: $0) }
    ) {
        self.isValidWord = isValidWord
        self.haptics = haptics
        self.pause = pause
        puzzle = nil
        onSubmission = { _ in }
    }

    init(
        puzzle: DecifrDailyPuzzle,
        progress: DecifrProgress?,
        isValidWord: ((String) -> Bool)? = nil,
        haptics: HapticsPlaying = HapticsEngine(),
        pause: @escaping @MainActor (Duration) async throws -> Void = { try await Task.sleep(for: $0) },
        onSubmission: @escaping ([String]) -> Void
    ) {
        self.puzzle = puzzle
        self.onSubmission = onSubmission
        self.isValidWord = isValidWord ?? DecifrService.acceptsGuess
        self.haptics = haptics
        self.pause = pause
        restore(progress)
    }

    deinit {
        feedbackDismissalTask?.cancel()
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
    var canStartNextPuzzle: Bool { isPractice && outcome != .playing }

    var boardMessage: String? {
        switch validationFeedback {
        case .incomplete: "Enter six letters."
        case .duplicate, .invalidWord, nil: nil
        }
    }

    var invalidWordMessage: String? {
        guard validationFeedback == .invalidWord else { return nil }
        return isPractice ? "That word is outside the practice dictionary." : "Not a valid word"
    }

    var unusedRowCount: Int {
        Self.attemptLimit - guesses.count - (outcome == .playing ? 1 : 0)
    }

    var dailyScore: Int? {
        guard !isPractice, outcome != .playing else { return nil }
        return outcome == .won ? DecifrDailyPuzzle.points(forWinningGuess: guesses.count) : 0
    }

    var completion: Completion? {
        guard outcome != .playing else { return nil }
        return Completion(answer: answer, won: outcome == .won, guessCount: guesses.count)
    }

    var subtitle: String {
        switch outcome {
        case .playing where validationFeedback == .duplicate: "You’ve already tried that word"
        case .playing: invalidWordMessage ?? "Find the hidden word in six guesses"
        case .won where guesses.count == 1: "You found \(answer) in 1 guess."
        case .won: "You found \(answer) in \(guesses.count) guesses"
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
        setValidationFeedback(nil)
        haptics.play(.letterEntered)
    }

    func deleteLetter() {
        guard outcome == .playing else { return }
        if !draft.isEmpty {
            hasInput = true
            draft.removeLast()
            haptics.play(.letterEntered)
        }
        setValidationFeedback(nil)
    }

    /// Returns a newly submitted winning guess for the board's reveal.
    @discardableResult
    func submitGuess() -> DecifrGuess? {
        guard outcome == .playing else { return nil }
        guard canSubmit else {
            setValidationFeedback(.incomplete)
            haptics.play(.backwordGuessIncorrect)
            return nil
        }
        guard !guesses.contains(where: { $0.word == draft }) else {
            setValidationFeedback(.duplicate)
            haptics.play(.backwordGuessIncorrect)
            return nil
        }
        let isWinning = draft == answer
        guard isWinning || ((!isPractice || Set(draft).count > 1) && isValidWord(draft)) else {
            setValidationFeedback(.invalidWord)
            haptics.play(.backwordGuessIncorrect)
            return nil
        }

        let guess = DecifrGuess(word: draft, answer: answer)
        guesses.append(guess)
        draft = ""
        setValidationFeedback(nil)
        switch outcome {
        case .playing: haptics.play(.backwordGuessProgress)
        case .won: haptics.play(.backwordGameWon)
        case .lost: haptics.play(.backwordGameLost)
        }
        onSubmission(guesses.map(\.word))
        return isWinning ? guess : nil
    }

    func nextPuzzle() {
        guard canStartNextPuzzle else { return }
        answerIndex = (answerIndex + 1) % Self.answers.count
        guesses = []
        draft = ""
        setValidationFeedback(nil)
    }

    private func setValidationFeedback(_ feedback: ValidationFeedback?) {
        feedbackDismissalTask?.cancel()
        feedbackDismissalTask = nil
        validationFeedback = feedback
        guard feedback == .invalidWord || feedback == .duplicate else { return }

        feedbackDismissalTask = Task { [weak self, pause] in
            do {
                try await pause(.seconds(2))
                try Task.checkCancellation()
            } catch {
                return
            }
            self?.validationFeedback = nil
            self?.feedbackDismissalTask = nil
        }
    }
}
