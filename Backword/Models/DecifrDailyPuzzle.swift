import Foundation

struct DecifrDailyPuzzle: Codable, Equatable, Identifiable {
    static let attemptLimit = 6
    private static let issueDateFormat = Date.ISO8601FormatStyle(timeZone: .gmt).year().month().day().dateSeparator(.dash)
    private static let firstIssueDate = try? issueDateFormat.parse("2026-12-07")

    let date: String
    let answer: String
    var id: String { date }

    var issueNumber: Int? {
        guard let first = Self.firstIssueDate, let release = try? Self.issueDateFormat.parse(date),
              Self.issueDateFormat.format(release) == date, release >= first else { return nil }
        return 1 + Int(release.timeIntervalSince(first) / 86_400)
    }

    static func isSixLetterWord(_ word: String) -> Bool {
        word.utf8.count == 6 && word.utf8.allSatisfy { (65...90).contains($0) }
    }

    static func points(forWinningGuess count: Int) -> Int {
        (1...attemptLimit).contains(count) ? min(5, attemptLimit + 1 - count) : 0
    }
}

struct DecifrProgress: Codable, Equatable {
    var schemaVersion = 1
    let date: String
    let guesses: [String]
    let updatedAt: String

    func isValid(for date: String) -> Bool {
        schemaVersion == 1 && self.date == date && (1...DecifrDailyPuzzle.attemptLimit).contains(guesses.count)
            && Set(guesses).count == guesses.count && guesses.allSatisfy(DecifrDailyPuzzle.isSixLetterWord)
    }

    func score(for puzzle: DecifrDailyPuzzle) -> Int? {
        guard isValid(for: puzzle.date) else { return nil }
        if guesses.last == puzzle.answer { return DecifrDailyPuzzle.points(forWinningGuess: guesses.count) }
        return guesses.count == DecifrDailyPuzzle.attemptLimit ? 0 : nil
    }
}

struct DecifrHistoryEntry: Codable, Equatable {
    let date: String
    var score: Int?
    var updatedAt: TimeInterval?
    var guessCount: Int?

    mutating func mergeLocalProgress(score: Int?, guessCount: Int, updatedAt: TimeInterval) {
        let local = Self(date: date, score: score, updatedAt: updatedAt, guessCount: guessCount)
        if local.rank > rank || (self.guessCount == nil && local.rank == rank) {
            self = local
        }
    }

    private var rank: (Int, Int, TimeInterval) {
        let priority = score.map { $0 > 0 ? 2 : 1 } ?? 0
        return (priority, priority == 2 ? 0 : guessCount ?? 0, updatedAt ?? 0)
    }

    static func currentStreak(in history: [String: DecifrHistoryEntry], release: ContentReleaseCalendar) -> Int {
        let todayScore = history[release.dailyDateString]?.score
        if todayScore == 0 { return 0 }
        var offset = todayScore == nil ? -1 : 0
        var streak = 0
        while let day = release.dailyDateString(offsetByDays: offset), (history[day]?.score ?? 0) > 0 {
            streak += 1
            offset -= 1
        }
        return streak
    }
}
