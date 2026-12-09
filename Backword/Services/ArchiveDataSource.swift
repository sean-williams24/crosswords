import Foundation

@MainActor
protocol ArchiveDataProviding {
    func availableMonths(for type: ArchiveGameType, policy: ArchiveLoadPolicy) async -> [ArchiveMonth]
    func loadMonth(_ month: ArchiveMonth, for type: ArchiveGameType, policy: ArchiveLoadPolicy) async -> ArchiveMonthContent
}

enum ArchiveLoadPolicy {
    case cacheFirst
    case networkFirst
}

@MainActor
final class ArchiveDataSource: ArchiveDataProviding {
    private let puzzleService: PuzzleService
    private let backwordService: BackwordService
    private let midwordService: MidwordService
    private let anagramService: AnagramService
    private let decifrService: DecifrService
    private let cache: CacheService

    init(
        puzzleService: PuzzleService,
        backwordService: BackwordService? = nil,
        midwordService: MidwordService? = nil,
        anagramService: AnagramService? = nil,
        cache: CacheService = CacheService()
    ) {
        self.puzzleService = puzzleService
        self.backwordService = backwordService ?? BackwordService(loadOnInit: false)
        self.midwordService = midwordService ?? MidwordService()
        self.anagramService = anagramService ?? AnagramService()
        self.decifrService = DecifrService()
        self.cache = cache
    }

    func availableMonths(for type: ArchiveGameType, policy: ArchiveLoadPolicy = .networkFirst) async -> [ArchiveMonth] {
        if policy == .cacheFirst, let cachedMonths = cache.loadArchiveMonths(for: type), !cachedMonths.isEmpty {
            return cachedMonths
        }

        if let networkMonths = try? await fetchMonths(for: type) {
            cache.saveArchiveMonths(networkMonths, for: type)
            return networkMonths
        }

        return cache.loadArchiveMonths(for: type) ?? []
    }

    func loadMonth(
        _ month: ArchiveMonth,
        for type: ArchiveGameType,
        policy: ArchiveLoadPolicy = .networkFirst
    ) async -> ArchiveMonthContent {
        if policy == .cacheFirst {
            let cached = cachedMonth(month, for: type)
            if !cached.isEmpty(for: type) {
                return cached
            }
        }

        if let networkContent = try? await fetchMonth(month, for: type) {
            save(networkContent, month: month, type: type)
            return networkContent
        }

        return cachedMonth(month, for: type)
    }

    func prefetchCurrentMonth() async {
        let releaseCalendar = ContentReleaseCalendar()
        let currentBackwordMonth = releaseCalendar.month(for: .backword)
        let currentMidwordMonth = releaseCalendar.month(for: .backword)
        let currentDailyMonth = releaseCalendar.month(for: .daily)
        let currentAnagramMonth = releaseCalendar.month(for: .anagram)
        let currentWeeklyMonth = releaseCalendar.month(for: .weekly)
        let currentDecifrMonth = releaseCalendar.month(for: .decifr)

        async let decifrMonths = availableMonths(for: .decifr, policy: .networkFirst)
        async let backwordMonths = availableMonths(for: .backword, policy: .networkFirst)
        async let midwordMonths = availableMonths(for: .midword, policy: .networkFirst)
        async let dailyMonths = availableMonths(for: .daily, policy: .networkFirst)
        async let anagramMonths = availableMonths(for: .anagram, policy: .networkFirst)
        async let weeklyMonths = availableMonths(for: .weekly, policy: .networkFirst)
        _ = await (decifrMonths, backwordMonths, midwordMonths, dailyMonths, anagramMonths, weeklyMonths)

        async let decifrContent = loadMonth(currentDecifrMonth, for: .decifr, policy: .networkFirst)
        async let backwordContent = loadMonth(currentBackwordMonth, for: .backword, policy: .networkFirst)
        async let midwordContent = loadMonth(currentMidwordMonth, for: .midword, policy: .networkFirst)
        async let dailyContent = loadMonth(currentDailyMonth, for: .daily, policy: .networkFirst)
        async let anagramContent = loadMonth(currentAnagramMonth, for: .anagram, policy: .networkFirst)
        async let weeklyContent = loadMonth(currentWeeklyMonth, for: .weekly, policy: .networkFirst)
        _ = await (decifrContent, backwordContent, midwordContent, dailyContent, anagramContent, weeklyContent)
    }

    private func fetchMonths(for type: ArchiveGameType) async throws -> [ArchiveMonth] {
        switch type {
        case .decifr:
            return try await decifrService.fetchArchiveMonths()
        case .backword:
            return try await backwordService.fetchArchiveMonths()
        case .midword:
            return try await midwordService.fetchArchiveMonths()
        case .daily:
            return try await puzzleService.fetchArchiveMonths()
        case .anagram:
            return await anagramService.fetchArchiveMonths()
        case .weekly:
            return try await puzzleService.fetchWeeklyArchiveMonths()
        }
    }

    private func fetchMonth(_ month: ArchiveMonth, for type: ArchiveGameType) async throws -> ArchiveMonthContent {
        switch type {
        case .decifr:
            return ArchiveMonthContent(decifrPuzzles: try await decifrService.fetchArchive(for: month))
        case .backword:
            return ArchiveMonthContent(backwordWords: try await backwordService.fetchBackwords(for: month))
        case .midword:
            return ArchiveMonthContent(midwordPuzzles: try await midwordService.fetchPuzzles(for: month))
        case .daily:
            return ArchiveMonthContent(dailyPuzzles: try await puzzleService.fetchPuzzles(for: month))
        case .anagram:
            let puzzles = await anagramService.fetchArchive(for: month)
            if puzzles.isEmpty,
               let cached = cache.loadAnagramArchive(for: month),
               !cached.isEmpty {
                return ArchiveMonthContent(anagramPuzzles: cached)
            }
            return ArchiveMonthContent(anagramPuzzles: puzzles)
        case .weekly:
            return ArchiveMonthContent(weeklyPuzzles: try await puzzleService.fetchWeeklyPuzzles(for: month))
        }
    }

    private func save(_ content: ArchiveMonthContent, month: ArchiveMonth, type: ArchiveGameType) {
        switch type {
        case .decifr:
            cache.saveDecifrArchive(content.decifrPuzzles, for: month)
        case .backword:
            cache.saveBackwordArchive(content.backwordWords, for: month)
        case .midword:
            cache.saveMidwordArchive(content.midwordPuzzles, for: month)
        case .daily:
            cache.saveDailyArchive(content.dailyPuzzles, for: month)
        case .anagram:
            cache.saveAnagramArchive(content.anagramPuzzles, for: month)
        case .weekly:
            cache.saveWeeklyArchive(content.weeklyPuzzles, for: month)
        }
    }

    private func cachedMonth(_ month: ArchiveMonth, for type: ArchiveGameType) -> ArchiveMonthContent {
        switch type {
        case .decifr:
            let today = ContentReleaseCalendar().dailyDateString
            return ArchiveMonthContent(decifrPuzzles: (cache.loadDecifrArchive(for: month) ?? []).filter { $0.date <= today })
        case .backword:
            return ArchiveMonthContent(backwordWords: cache.loadBackwordArchive(for: month) ?? [])
        case .midword:
            return ArchiveMonthContent(midwordPuzzles: cache.loadMidwordArchive(for: month) ?? [])
        case .daily:
            return ArchiveMonthContent(dailyPuzzles: cache.loadDailyArchive(for: month) ?? [])
        case .anagram:
            return ArchiveMonthContent(anagramPuzzles: cache.loadAnagramArchive(for: month) ?? [])
        case .weekly:
            return ArchiveMonthContent(weeklyPuzzles: cache.loadWeeklyArchive(for: month) ?? [])
        }
    }
}
