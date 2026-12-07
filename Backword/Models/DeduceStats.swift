import Foundation

struct DeduceStats {
    let rows: [GuessStatsHistoryRow]
    let currentStreak: Int
    let longestStreak: Int
    let gamesWon: Int
    let winRate: Int
    let guessDistribution: [Int: Int]
    let rollingScore: Int

    init(history: [String: DeduceHistoryEntry], release: ContentReleaseCalendar = ContentReleaseCalendar()) {
        let today = release.dailyDateString
        let completed = history.values.filter { $0.date <= today && $0.score != nil }
        let wins = completed.filter { ($0.score ?? 0) > 0 }.sorted { $0.date < $1.date }
        gamesWon = wins.count
        winRate = completed.isEmpty ? 0 : Int((100 * Double(wins.count) / Double(completed.count)).rounded())
        guessDistribution = wins.compactMap(\.guessCount).reduce(into: [:]) { counts, guess in
            counts[guess, default: 0] += 1
        }
        currentStreak = DeduceHistoryEntry.currentStreak(in: history, release: release)

        let formatter = DateFormatter()
        formatter.calendar = release.calendar
        formatter.timeZone = release.calendar.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        var previous: Date?
        var run = 0
        var best = 0
        for win in wins {
            guard let date = formatter.date(from: win.date) else { continue }
            let expected = previous.flatMap { release.calendar.date(byAdding: .day, value: 1, to: $0) }
            run = expected == date ? run + 1 : 1
            best = max(best, run)
            previous = date
        }
        longestStreak = best

        rows = (0..<OverallRating.windowDays).compactMap { offset in
            guard let key = release.dailyDateString(offsetByDays: -offset),
                  let date = formatter.date(from: key) else { return nil }
            let entry = history[key]
            let outcome: GuessStatsHistoryRow.Outcome
            if let score = entry?.score {
                outcome = score > 0 ? .solved : .failed
            } else {
                outcome = entry?.guessCount == nil ? .unplayed : .inProgress
            }
            return GuessStatsHistoryRow(
                dateStr: key, date: date, isToday: offset == 0,
                score: entry?.score ?? 0, guessCount: entry?.guessCount, outcome: outcome
            )
        }
        rollingScore = rows.reduce(0) { $0 + $1.score }
    }
}
