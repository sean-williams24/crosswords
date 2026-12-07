enum SixfoldLetterFeedback: Int, CaseIterable {
    case rightPlace = 3
    case elsewhere = 2
    case noMatch = 1

    var label: String {
        switch self {
        case .rightPlace: "Right place"
        case .elsewhere: "Elsewhere"
        case .noMatch: "No remaining match"
        }
    }
}

struct SixfoldGuess: Identifiable {
    let word: String
    let feedback: [SixfoldLetterFeedback]
    var id: String { word }

    init(word: String, answer: String) {
        self.word = word
        let pairs = zip(word, answer)
        var remaining: [Character: Int] = [:]
        for (letter, target) in pairs where letter != target {
            remaining[target, default: 0] += 1
        }

        feedback = pairs.map { letter, target in
            if letter == target { return .rightPlace }
            guard remaining[letter, default: 0] > 0 else { return .noMatch }
            remaining[letter, default: 0] -= 1
            return .elsewhere
        }
    }
}
