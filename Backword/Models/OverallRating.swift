import SwiftUI

// MARK: - Daily Score

/// Recorded scores for a single calendar day across all games.
struct DailyScore: Codable {
    let date: String          // "yyyy-MM-dd"
    var dailyCrossword: Int   // 0–5
    var weeklyCrossword: Int? // 0–5, nil if not Pro or no weekly that week
    var backword: Int         // 0–5
    var midword: Int = 0     // 0–5; absent in ratings saved before Midword

    var anagram: Int = 0
    var decifr: Int?

    var total: Int { dailyCrossword + (weeklyCrossword ?? 0) + backword + midword + anagram + (decifr ?? 0) }

    init(date: String, dailyCrossword: Int, weeklyCrossword: Int?, backword: Int, midword: Int = 0, anagram: Int = 0, decifr: Int? = nil) {
        self.date = date
        self.dailyCrossword = dailyCrossword
        self.weeklyCrossword = weeklyCrossword
        self.backword = backword
        self.midword = midword
        self.anagram = anagram
        self.decifr = decifr
    }

    enum CodingKeys: String, CodingKey {
        case date, dailyCrossword, weeklyCrossword, backword, midword, anagram
        case decifr = "deduce"
    }

    init(from decoder: Decoder) throws {
        let data = try decoder.container(keyedBy: CodingKeys.self)
        date = try data.decode(String.self, forKey: .date)
        dailyCrossword = try data.decode(Int.self, forKey: .dailyCrossword)
        weeklyCrossword = try data.decodeIfPresent(Int.self, forKey: .weeklyCrossword)
        backword = try data.decode(Int.self, forKey: .backword)
        midword = try data.decodeIfPresent(Int.self, forKey: .midword) ?? 0
        anagram = try data.decodeIfPresent(Int.self, forKey: .anagram) ?? 0
        decifr = try data.decodeIfPresent(Int.self, forKey: .decifr)
    }
}

// MARK: - Game Rating Category

enum RatingGameCategory: String, CaseIterable {
    case backword
    case midword
    case anagram
    case dailyCrossword
    case weeklyCrossword

    var displayName: String {
        switch self {
        case .backword:
            return "Backword"
        case .midword:
            return "Midword"
        case .anagram:
            return "Anagram"
        case .dailyCrossword:
            return "Quick crossword"
        case .weeklyCrossword:
            return "Weekly crossword"
        }
    }

    var maxPoints: Int {
        switch self {
        case .backword, .midword, .anagram, .dailyCrossword:
            return 14 * 5
        case .weeklyCrossword:
            return 2 * 5
        }
    }
}

// MARK: - Rating Tier

enum RatingTier: CaseIterable {
    case novice, scribe, linguist, grandmaster, virtuoso

    var displayName: String {
        switch self {
        case .novice:     return "Novice"
        case .scribe:      return "Scribe"
        case .linguist:    return "Linguist"
        case .grandmaster: return "Grandmaster"
        case .virtuoso:    return "Virtuoso"
        }
    }

    var color: Color {
        switch self {
        case .novice:     return Color(.systemGray)
        case .scribe:      return Color(red: 0.4, green: 0.6, blue: 0.9)
        case .linguist:    return Color(red: 0.2, green: 0.5, blue: 0.95)
        case .grandmaster: return Color(red: 0.1, green: 0.35, blue: 0.85)
        case .virtuoso:    return Color(red: 0.85, green: 0.65, blue: 0.2)
        }
    }

    var gradient: LinearGradient {
        switch self {
        case .virtuoso:
            return LinearGradient(
                colors: [Color(red: 0.95, green: 0.8, blue: 0.3),
                         Color(red: 0.85, green: 0.55, blue: 0.15)],
                startPoint: .leading, endPoint: .trailing
            )
        default:
            return LinearGradient(colors: [color], startPoint: .leading, endPoint: .trailing)
        }
    }

    /// Minimum fraction (0–1) of max possible points to reach this tier.
    var threshold: Double {
        switch self {
        case .novice:     return 0.0
        case .scribe:      return 0.2
        case .linguist:    return 0.5
        case .grandmaster: return 0.75
        case .virtuoso:    return 0.9
        }
    }

    var nextThreshold: Double {
        switch self {
        case .novice:     return 0.2
        case .scribe:      return 0.5
        case .linguist:    return 0.75
        case .grandmaster: return 0.9
        case .virtuoso:    return 1.0
        }
    }

    static func forFraction(_ fraction: Double) -> RatingTier {
        allCases.reversed().first { $0.threshold <= fraction } ?? .novice
    }
}

// MARK: - Scoring Helpers

extension Int {
    /// Convert a completion percentage (0–100) to a crossword score (0–5).
    static func crosswordScore(percentComplete: Int) -> Int {
        switch percentComplete {
        case 100:      return 5
        case 75...99:  return 4
        case 50...74:  return 3
        case 25...49:  return 2
        case 1...24:   return 1
        default:       return 0
        }
    }

    /// Convert a Backword guess count to a score (0–5). nil = loss.
    static func backwordScore(guessCount: Int?) -> Int {
        guard let n = guessCount else { return 0 }
        return Swift.max(0, 6 - n) // 1→5, 2→4, 3→3, 4→2, 5→1
    }
}

// MARK: - Overall Rating

struct OverallRating: Codable {
    var dailyScores: [DailyScore] = []
    static let midwordLaunchDate = "2026-10-01"

    // MARK: - Rolling 14-day window

    static let windowDays = 14

    private var window: [DailyScore] {
        let range = Self.windowDateRange()
        return dailyScores.filter { $0.date >= range.cutoff && $0.date <= range.today }
    }

    func totalPoints(isPro: Bool) -> Int {
        window.reduce(0) { $0 + scoreFor($1, isPro: isPro) }
    }

    func maxPoints(
        isPro: Bool, now: Date = Date(), calendar: Calendar = .current,
        firstAnagramRelease: String? = UserDefaults.standard.string(forKey: "Anagram.firstReleaseDate")
    ) -> Int {
        // Quick Crossword + Backword every day = 10 pts/day
        // Pro users also get up to 2 weekly puzzles in a 14-day window = 10 pts
        let dailyMax = Self.windowDays * 5 * 2   // 140
        let weeklyMax = isPro ? 2 * 5 : 0        // 10 or 0
        let range = Self.windowDateRange(now: now, calendar: calendar)
        let midwordDays = Self.midwordEligibleDays(in: range)
        let decifrDays = dailyScores.filter { $0.date >= range.cutoff && $0.date <= range.today && $0.decifr != nil }.count
        return dailyMax + weeklyMax + (midwordDays + decifrDays) * 5 + Self.anagramPossiblePoints(
            now: now, calendar: calendar, firstRelease: firstAnagramRelease
        )
    }

    func fraction(
        isPro: Bool, now: Date = Date(), calendar: Calendar = .current,
        firstAnagramRelease: String? = UserDefaults.standard.string(forKey: "Anagram.firstReleaseDate")
    ) -> Double {
        let max = maxPoints(
            isPro: isPro,
            now: now,
            calendar: calendar,
            firstAnagramRelease: firstAnagramRelease
        )
        guard max > 0 else { return 0 }
        return min(Double(totalPoints(isPro: isPro)) / Double(max), 1.0)
    }

    func points(for category: RatingGameCategory) -> Int {
        let total = window.reduce(0) { total, day in
            let score: Int
            switch category {
            case .backword:
                score = day.backword
            case .midword:
                score = day.midword
            case .anagram:
                score = day.anagram
            case .dailyCrossword:
                score = day.dailyCrossword
            case .weeklyCrossword:
                score = day.weeklyCrossword ?? 0
            }
            return total + Self.clampScore(score)
        }
        return min(total, category.maxPoints)
    }

    /// Returns the persisted release-window score for one game/date. This is
    /// used once when guest progress becomes account-scoped, so old aggregate
    /// data is converted into a durable per-puzzle snapshot.
    func score(for category: RatingGameCategory, date: String) -> Int {
        guard let day = dailyScores.first(where: { $0.date == date }) else { return 0 }
        switch category {
        case .backword: return day.backword
        case .midword: return day.midword
        case .anagram: return day.anagram
        case .dailyCrossword: return day.dailyCrossword
        case .weeklyCrossword: return day.weeklyCrossword ?? 0
        }
    }

    func maxPoints(for category: RatingGameCategory) -> Int {
        category == .midword ? Self.midwordEligibleDays(in: Self.windowDateRange()) * 5 : category.maxPoints
    }

    func fraction(for category: RatingGameCategory) -> Double {
        let maximum = maxPoints(for: category)
        guard maximum > 0 else { return 0 }
        return min(max(Double(points(for: category)) / Double(maximum), 0), 1)
    }

    func tier(for category: RatingGameCategory) -> RatingTier {
        RatingTier.forFraction(fraction(for: category))
    }

    func tier(
        isPro: Bool, now: Date = Date(), calendar: Calendar = .current,
        firstAnagramRelease: String? = UserDefaults.standard.string(forKey: "Anagram.firstReleaseDate")
    ) -> RatingTier {
        RatingTier.forFraction(fraction(
            isPro: isPro,
            now: now,
            calendar: calendar,
            firstAnagramRelease: firstAnagramRelease
        ))
    }

    private func scoreFor(_ day: DailyScore, isPro: Bool) -> Int {
        Self.clampScore(day.dailyCrossword)
            + (isPro ? Self.clampScore(day.weeklyCrossword ?? 0) : 0)
            + Self.clampScore(day.backword)
            + (day.date >= Self.midwordLaunchDate ? Self.clampScore(day.midword) : 0)
            + Self.clampScore(day.anagram)
            + Self.clampScore(day.decifr ?? 0)
    }

    // MARK: - Mutation

    mutating func upsertDailyCrossword(score: Int, date: String) {
        upsert(date: date) { $0.dailyCrossword = Self.clampScore(score) }
    }

    mutating func upsertWeeklyCrossword(score: Int, date: String) {
        upsert(date: date) { $0.weeklyCrossword = Self.clampScore(score) }
    }

    mutating func upsertBackword(score: Int, date: String) {
        upsert(date: date) { $0.backword = Self.clampScore(score) }
    }

    mutating func upsertMidword(score: Int, date: String) {
        guard date >= Self.midwordLaunchDate else { return }
        upsert(date: date) { $0.midword = Self.clampScore(score) }
    }

    mutating func upsertAnagram(score: Int, date: String) {
        upsert(date: date) { $0.anagram = Self.clampScore(score) }
    }

    mutating func applyDecifrHistory(_ history: [String: DecifrHistoryEntry]) {
        let range = Self.windowDateRange()
        for index in dailyScores.indices {
            dailyScores[index].decifr = history[dailyScores[index].date].map { Self.clampScore($0.score ?? 0) }
        }
        let scoredDates = Set(dailyScores.map(\.date))
        for (date, entry) in history where date >= range.cutoff && date <= range.today && !scoredDates.contains(date) {
            dailyScores.append(DailyScore(
                date: date, dailyCrossword: 0, weeklyCrossword: nil, backword: 0,
                decifr: Self.clampScore(entry.score ?? 0)
            ))
        }
        normalize()
    }

    private mutating func upsert(date: String, update: (inout DailyScore) -> Void) {
        if let idx = dailyScores.firstIndex(where: { $0.date == date }) {
            update(&dailyScores[idx])
        } else {
            var entry = DailyScore(date: date, dailyCrossword: 0, weeklyCrossword: nil, backword: 0)
            update(&entry)
            dailyScores.append(entry)
        }
        trim()
    }

    mutating func trim() {
        normalize()
    }

    mutating func normalize() {
        let range = Self.windowDateRange()
        dailyScores = dailyScores
            .filter { $0.date >= range.cutoff && $0.date <= range.today }
            .reduce(into: [String: DailyScore]()) { scoresByDate, day in
                let normalized = Self.normalized(day)
                guard var existing = scoresByDate[normalized.date] else {
                    scoresByDate[normalized.date] = normalized
                    return
                }

                existing.dailyCrossword = max(existing.dailyCrossword, normalized.dailyCrossword)
                existing.backword = max(existing.backword, normalized.backword)
                existing.midword = max(existing.midword, normalized.midword)
                existing.anagram = max(existing.anagram, normalized.anagram)
                if let decifr = normalized.decifr {
                    existing.decifr = max(existing.decifr ?? 0, decifr)
                }
                switch (existing.weeklyCrossword, normalized.weeklyCrossword) {
                case let (existingScore?, normalizedScore?):
                    existing.weeklyCrossword = max(existingScore, normalizedScore)
                case (nil, let normalizedScore?):
                    existing.weeklyCrossword = normalizedScore
                default:
                    break
                }
                scoresByDate[normalized.date] = existing
            }
            .values
            .sorted { $0.date > $1.date }
    }

    private static func normalized(_ day: DailyScore) -> DailyScore {
        DailyScore(
            date: day.date,
            dailyCrossword: clampScore(day.dailyCrossword),
            weeklyCrossword: day.weeklyCrossword.map(clampScore),
            backword: clampScore(day.backword),
            midword: clampScore(day.midword),
            anagram: clampScore(day.anagram),
            decifr: day.decifr.map(clampScore)
        )
    }

    private static func clampScore(_ score: Int) -> Int {
        min(max(score, 0), 5)
    }

    private static func midwordEligibleDays(in range: (cutoff: String, today: String)) -> Int {
        guard range.today >= midwordLaunchDate else { return 0 }
        let first = max(range.cutoff, midwordLaunchDate)
        // These strings are calendar dates. Use UTC for parsing and counting so
        // a device's daylight-saving transition cannot remove an eligible day.
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.dateFormat = "yyyy-MM-dd"
        guard let start = formatter.date(from: first),
              let end = formatter.date(from: range.today) else { return 0 }
        return min(windowDays, max(0, calendar.dateComponents([.day], from: start, to: end).day ?? 0) + 1)
    }

    static func anagramPossiblePoints(
        now: Date = Date(), calendar: Calendar = .current,
        firstRelease: String? = UserDefaults.standard.string(forKey: "Anagram.firstReleaseDate")
    ) -> Int {
        guard let firstRelease else { return 0 }
        let releaseCalendar = ContentReleaseCalendar(now: now, calendar: calendar)
        return (0..<windowDays).reduce(0) { total, offset in
            guard let day = releaseCalendar.dailyDateString(offsetByDays: -offset), day >= firstRelease else { return total }
            return total + 5
        }
    }

    static func windowDateRange(
        now: Date = Date(),
        calendar: Calendar = Calendar.current
    ) -> (cutoff: String, today: String) {
        let releaseCalendar = ContentReleaseCalendar(now: now, calendar: calendar)
        let cutoff = releaseCalendar.dailyDateString(offsetByDays: -(windowDays - 1)) ?? releaseCalendar.dailyDateString
        return (cutoff, releaseCalendar.dailyDateString)
    }

    static let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = TimeZone.current
        return f
    }()
}

// MARK: - Persistence

extension OverallRating {
    private static var fileURL: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Backword", isDirectory: true)
        return ProgressStorageNamespace.directory(base: base)
            .appendingPathComponent("overall_rating.json")
    }

    func save() {
        let dir = Self.fileURL.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        if let data = try? JSONEncoder().encode(self) {
            try? data.write(to: Self.fileURL, options: .atomic)
        }
    }

    static func load() -> OverallRating {
        guard let data = try? Data(contentsOf: fileURL),
              var rating = try? JSONDecoder().decode(OverallRating.self, from: data)
        else { return OverallRating() }
        rating.trim()
        return rating
    }
}
