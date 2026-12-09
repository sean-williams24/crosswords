import Foundation
import Combine
import Supabase

@MainActor
final class DecifrService: ObservableObject {
    @Published private(set) var progressRevision = 0

    private struct DateRow: Decodable {
        let date: String
    }

    private struct SavedProgress: Codable, Equatable {
        let progress: DecifrProgress
        let pending: Bool
    }

    private struct CloudRow: Decodable {
        let payload: DecifrProgress
    }

    private struct MergeRequest: Encodable {
        let p_account_id: UUID
        let p_date: String
        let p_guesses: [String]
        let p_updated_at: String
    }

    private let client: Supabase.SupabaseClient
    private let defaults: UserDefaults
    private let timestamp: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions.insert(.withFractionalSeconds)
        return formatter
    }()

    init(client: Supabase.SupabaseClient = SupabaseClient.shared.client, defaults: UserDefaults = .standard) {
        self.client = client
        self.defaults = defaults
    }

    static func acceptsGuess(_ word: String) -> Bool {
        acceptedGuesses.contains(word)
    }

    private static let acceptedGuesses: Set<String> = {
        guard let url = Bundle.main.url(forResource: "DecifrGuesses", withExtension: "txt"),
              let text = try? String(contentsOf: url, encoding: .utf8) else { return [] }
        return Set(text.split(whereSeparator: \.isNewline)
            .filter { !$0.hasPrefix("#") }
            .flatMap { $0.split(separator: " ").map(String.init) })
    }()

    func cachedPuzzle(date: String) -> DecifrDailyPuzzle? {
        let puzzle: DecifrDailyPuzzle? = read(puzzleKey(date))
        guard let puzzle, puzzle.date == date, DecifrDailyPuzzle.isSixLetterWord(puzzle.answer) else { return nil }
        return puzzle
    }

    func cachedProgress(account: UUID?, date: String) -> DecifrProgress? {
        let record: SavedProgress? = read(key(account, "progress", date))
        guard let progress = record?.progress, progress.isValid(for: date) else { return nil }
        return progress
    }

    func cachedHistoryEntry(account: UUID?, date: String) -> DecifrHistoryEntry? {
        let cloud: [DecifrHistoryEntry]? = read(key(account, "history", ""))
        return mergedHistoryEntry(account: account, date: date, cloud: cloud?.first { $0.date == date })
    }

    func archiveHistoryEntry(account: UUID?, puzzle: DecifrDailyPuzzle) -> DecifrHistoryEntry {
        let cloud: [DecifrHistoryEntry]? = read(key(account, "history", ""))
        return mergedHistoryEntry(
            account: account, puzzle: puzzle, cloud: cloud?.first { $0.date == puzzle.date }
        )
    }

    func cachedHistory(account: UUID?) -> [String: DecifrHistoryEntry] {
        let cloud: [DecifrHistoryEntry]? = read(key(account, "history", ""))
        var history = Dictionary((cloud ?? []).map { ($0.date, $0) }, uniquingKeysWith: { first, _ in first })
        let prefix = puzzleKey("")
        for storageKey in defaults.dictionaryRepresentation().keys where storageKey.hasPrefix(prefix) {
            let date = String(storageKey.dropFirst(prefix.count))
            history[date] = mergedHistoryEntry(account: account, date: date, cloud: history[date])
        }
        return history
    }

    private func mergedHistoryEntry(account: UUID?, date: String, cloud: DecifrHistoryEntry?) -> DecifrHistoryEntry? {
        guard let puzzle = cachedPuzzle(date: date) else { return cloud }
        return mergedHistoryEntry(account: account, puzzle: puzzle, cloud: cloud)
    }

    private func mergedHistoryEntry(account: UUID?, puzzle: DecifrDailyPuzzle, cloud: DecifrHistoryEntry?) -> DecifrHistoryEntry {
        var entry = cloud ?? DecifrHistoryEntry(date: puzzle.date)
        if let progress = cachedProgress(account: account, date: puzzle.date) {
            let updatedAt = timestamp.date(from: progress.updatedAt)
                ?? ISO8601DateFormatter().date(from: progress.updatedAt)
            entry.mergeLocalProgress(
                score: progress.score(for: puzzle), guessCount: progress.guesses.count,
                updatedAt: updatedAt?.timeIntervalSince1970 ?? 0
            )
        }
        return entry
    }

    func refreshHistory(account: UUID?, today: String) async throws {
        try requireActiveAccount(account)
        let rows: [DecifrHistoryEntry] = try await client.rpc(
            "deduce_rating_history", params: ["p_today": today, "p_account_id": account?.uuidString]
        ).execute().value
        try requireActiveAccount(account)
        let storageKey = key(account, "history", "")
        let previous: [DecifrHistoryEntry]? = read(storageKey)
        if previous != rows {
            write(rows, storageKey)
            progressRevision += 1
        }
    }

    func fetchArchiveMonths() async throws -> [ArchiveMonth] {
        let today = ContentReleaseCalendar().dailyDateString
        let pageSize = 500
        var offset = 0
        var months: Set<ArchiveMonth> = []
        while true {
            let rows: [DateRow] = try await client.from("deduce_puzzles").select("date")
                .lte("date", value: today).order("date", ascending: false)
                .range(from: offset, to: offset + pageSize - 1).execute().value
            months.formUnion(rows.compactMap { ArchiveMonth.from(dateString: $0.date) })
            if rows.count < pageSize { return months.sorted(by: >) }
            offset += rows.count
        }
    }

    func fetchArchive(for month: ArchiveMonth) async throws -> [DecifrDailyPuzzle] {
        let range = month.dateRange()
        let today = ContentReleaseCalendar().dailyDateString
        guard range.lowerBound <= today else { return [] }
        let rows: [DecifrDailyPuzzle] = try await client.from("deduce_puzzles").select("date,answer")
            .gte("date", value: range.lowerBound).lte("date", value: min(range.upperBound, today))
            .order("date", ascending: false).execute().value
        return rows.filter { DecifrDailyPuzzle.isSixLetterWord($0.answer) }
    }

    func cachePuzzle(_ puzzle: DecifrDailyPuzzle) {
        write(puzzle, puzzleKey(puzzle.date))
    }

    func loadPuzzle(date: String) async throws -> DecifrDailyPuzzle? {
        try Task.checkCancellation()
        let rows: [DecifrDailyPuzzle] = try await client.from("deduce_puzzles")
            .select("date,answer").eq("date", value: date).limit(1).execute().value
        try Task.checkCancellation()
        let puzzle = rows.first
        write(puzzle, puzzleKey(date))
        return cachedPuzzle(date: date)
    }

    func saveProgress(account: UUID?, date: String, guesses: [String]) {
        let progress = DecifrProgress(date: date, guesses: guesses, updatedAt: timestamp.string(from: Date()))
        write(SavedProgress(progress: progress, pending: account != nil), key(account, "progress", date))
        progressRevision += 1
    }

    @discardableResult
    func syncProgress(account: UUID, date: String) async throws -> DecifrProgress? {
        try requireActiveAccount(account)
        let storageKey = key(account, "progress", date)
        let snapshot: SavedProgress? = read(storageKey)
        let resolved: DecifrProgress?
        if let record = snapshot, record.pending, record.progress.isValid(for: date) {
            let request = MergeRequest(p_account_id: account, p_date: date, p_guesses: record.progress.guesses,
                                       p_updated_at: record.progress.updatedAt)
            resolved = try await client.rpc("merge_deduce_progress", params: request).execute().value
        } else {
            let rows: [CloudRow] = try await client.from("game_progress").select("payload")
                .eq("user_id", value: account.uuidString).eq("game_type", value: "deduce")
                .eq("content_key", value: date).limit(1).execute().value
            resolved = rows.first?.payload
        }
        try requireActiveAccount(account)

        let current: SavedProgress? = read(storageKey)
        if snapshot == current, let resolved, resolved.isValid(for: date) {
            write(SavedProgress(progress: resolved, pending: false), storageKey)
            if resolved != current?.progress { progressRevision += 1 }
        }
        return cachedProgress(account: account, date: date)
    }

    func retryPreviousSaves(account: UUID, today: String) async {
        let keyPrefix = key(account, "progress", "")
        for storageKey in defaults.dictionaryRepresentation().keys where storageKey.hasPrefix(keyPrefix) {
            guard !Task.isCancelled else { return }
            let date = String(storageKey.dropFirst(keyPrefix.count))
            let record: SavedProgress? = read(storageKey)
            if date < today, record?.pending == true {
                _ = try? await syncProgress(account: account, date: date)
            }
        }
    }

    func hasPendingSaves(account: UUID) -> Bool {
        let keyPrefix = key(account, "progress", "")
        return defaults.dictionaryRepresentation().keys.contains { storageKey in
            guard storageKey.hasPrefix(keyPrefix) else { return false }
            let record: SavedProgress? = read(storageKey)
            return record?.pending == true
        }
    }

    private func requireActiveAccount(_ account: UUID?) throws {
        try Task.checkCancellation()
        guard client.auth.currentSession?.user.id == account else { throw CancellationError() }
    }

    // Keep the installed app's cache keys so existing rounds can resume after an update.
    private func puzzleKey(_ date: String) -> String {
        "intervls.deduce.v1.puzzle.\(date)"
    }

    private func key(_ account: UUID?, _ type: String, _ date: String) -> String {
        "intervls.deduce.v1.\(account?.uuidString ?? "guest").\(type).\(date)"
    }

    private func read<Value: Decodable>(_ key: String) -> Value? {
        guard let data = defaults.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(Value.self, from: data)
    }

    private func write<Value: Encodable>(_ value: Value?, _ key: String) {
        if let value, let data = try? JSONEncoder().encode(value) {
            defaults.set(data, forKey: key)
        } else {
            defaults.removeObject(forKey: key)
        }
    }
}
