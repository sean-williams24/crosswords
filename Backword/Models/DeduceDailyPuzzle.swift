import Foundation

struct DeduceDailyPuzzle: Codable, Equatable {
    let date: String
    let answer: String

    static func isSixLetterWord(_ word: String) -> Bool {
        word.utf8.count == 6 && word.utf8.allSatisfy { (65...90).contains($0) }
    }
}

struct DeduceProgress: Codable, Equatable {
    var schemaVersion = 1
    let date: String
    let guesses: [String]
    let updatedAt: String

    func isValid(for date: String) -> Bool {
        schemaVersion == 1 && self.date == date && (1...6).contains(guesses.count)
            && Set(guesses).count == guesses.count && guesses.allSatisfy(DeduceDailyPuzzle.isSixLetterWord)
    }
}
