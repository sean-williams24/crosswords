import Foundation
import Combine
import Testing
@testable import Backword

@Suite("Archive Month Tests")
@MainActor
struct ArchiveViewModelTests {

    @Test("Month range uses calendar month bounds")
    func monthRange() {
        let february = ArchiveMonth(year: 2024, month: 2)

        #expect(february.dateRange().lowerBound == "2024-02-01")
        #expect(february.dateRange().upperBound == "2024-02-29")
    }

    @Test("Months sort newest first for archive display")
    func monthOrdering() {
        let months = [
            ArchiveMonth(year: 2026, month: 4),
            ArchiveMonth(year: 2025, month: 12),
            ArchiveMonth(year: 2026, month: 6)
        ].sorted(by: >)

        #expect(months.map(\.key) == ["2026-06", "2026-04", "2025-12"])
    }

    @Test("Initial load fetches current month playable games")
    func initialLoadFetchesCurrentMonthGames() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()

        #expect(viewModel.currentDecifrPuzzles.map(\.date) == ["2026-06-13"])
        #expect(viewModel.currentBackwordWords.map(\.id) == ["backword-current"])
        #expect(viewModel.currentDailyPuzzles.map(\.id) == ["daily-current"])
        #expect(viewModel.currentAnagramPuzzles.map(\.id) == ["anagram-current"])
        #expect(viewModel.currentWeeklyPuzzles.map(\.id) == ["weekly-current"])
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .backword, month: currentMonth)))
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .decifr, month: currentMonth)))
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .midword, month: currentMonth)))
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .daily, month: currentMonth)))
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .anagram, month: currentMonth)))
        #expect(dataSource.loadedMonths.contains(ArchiveMonthKey(type: .weekly, month: currentMonth)))
        #expect(dataSource.monthLoadPolicies.allSatisfy { $0 == .cacheFirst })
    }

    @Test("Earlier months exclude current month")
    func earlierMonthsExcludeCurrentMonth() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let previousMonth = ArchiveMonth(year: 2026, month: 5)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: previousMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()

        #expect(viewModel.earlierMonths(for: .daily) == [previousMonth])
    }

    @Test("Initial load asks archive source for cached month indexes")
    func initialLoadUsesCachedMonthIndexes() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()

        #expect(dataSource.availableMonthPolicies.count == ArchiveGameType.allCases.count)
        #expect(dataSource.availableMonthPolicies.allSatisfy { $0 == .cacheFirst })
    }

    @Test("Expanding older month uses network first")
    func expandingOlderMonthUsesNetworkFirst() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let previousMonth = ArchiveMonth(year: 2026, month: 5)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: previousMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()
        await viewModel.expandOrCollapse(previousMonth, for: .daily)

        #expect(dataSource.loadPolicy(for: ArchiveMonthKey(type: .daily, month: previousMonth)) == .networkFirst)
    }

    @Test("Decifr loads older rounds on expansion and opens the selected date")
    func opensDecifrFromEarlierMonth() async throws {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let olderMonth = ArchiveMonth(year: 2026, month: 5)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: olderMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)
        let olderKey = ArchiveMonthKey(type: .decifr, month: olderMonth)

        await viewModel.loadInitialArchive()
        viewModel.selectedTab = .decifr
        #expect(viewModel.activeType == .decifr)
        #expect(viewModel.earlierMonths(for: .decifr) == [olderMonth])
        #expect(!dataSource.loadedMonths.contains(olderKey))

        await viewModel.expandOrCollapse(olderMonth, for: .decifr)
        let puzzle = try #require(viewModel.expandedContent(for: .decifr)?.decifrPuzzles.first)
        viewModel.openDecifr(puzzle)

        #expect(dataSource.loadPolicy(for: olderKey) == .networkFirst)
        #expect(viewModel.selectedDecifrPuzzle?.date == "2026-05-01")
        #expect(viewModel.showDecifrPuzzle)
    }

    @Test("Expanding a second month collapses the previous month in the same tab")
    func expandingSecondMonthCollapsesPreviousMonth() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let may = ArchiveMonth(year: 2026, month: 5)
        let april = ArchiveMonth(year: 2026, month: 4)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: may, additionalOlderMonth: april)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()
        await viewModel.expandOrCollapse(may, for: .daily)
        await viewModel.expandOrCollapse(april, for: .daily)

        #expect(viewModel.expandedMonth(for: .daily) == april)
        #expect(!viewModel.isExpanded(may, for: .daily))
    }

    @Test("Expanded month is preserved per tab")
    func expandedMonthIsPreservedPerTab() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let may = ArchiveMonth(year: 2026, month: 5)
        let april = ArchiveMonth(year: 2026, month: 4)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: may, additionalOlderMonth: april)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()
        await viewModel.expandOrCollapse(may, for: .daily)
        await viewModel.expandOrCollapse(april, for: .weekly)

        #expect(viewModel.expandedMonth(for: .daily) == may)
        #expect(viewModel.expandedMonth(for: .weekly) == april)
    }

    @Test("Opening archive puzzle captures newest loaded weekly as current")
    func openingArchivePuzzleCapturesNewestLoadedWeeklyAsCurrent() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let previousMonth = ArchiveMonth(year: 2026, month: 5)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: previousMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)

        await viewModel.loadInitialArchive()
        let puzzle = makePuzzle(id: "daily-archive", date: "2026-06-12")
        viewModel.openPuzzle(puzzle, type: .daily)

        #expect(viewModel.selectedPuzzle?.id == "daily-archive")
        #expect(viewModel.selectedPuzzleLaunchContext == .archive(type: .daily, currentWeeklyPuzzleId: "weekly-current"))
    }

    @Test("Opening an Anagram stays in the shared archive navigation")
    func openingAnagramUsesArchiveNavigation() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)
        let puzzle = makeAnagram(id: "anagram-archive", date: "2026-06-12")

        viewModel.openAnagram(puzzle)

        #expect(viewModel.selectedAnagramPuzzle == puzzle)
        #expect(viewModel.showAnagramPuzzle)
    }

    @Test("Switching between already loaded months publishes a view update")
    func switchingLoadedMonthsPublishesUpdate() async {
        let currentMonth = ArchiveMonth(year: 2026, month: 6)
        let may = ArchiveMonth(year: 2026, month: 5)
        let april = ArchiveMonth(year: 2026, month: 4)
        let dataSource = MockArchiveDataSource(currentMonth: currentMonth, olderMonth: may, additionalOlderMonth: april)
        let viewModel = ArchiveViewModel(dataSource: dataSource, currentMonth: currentMonth)
        var updateCount = 0
        let cancellable = viewModel.objectWillChange.sink {
            updateCount += 1
        }

        await viewModel.loadInitialArchive()
        await viewModel.expandOrCollapse(may, for: .daily)
        await viewModel.expandOrCollapse(april, for: .daily)
        let updatesBeforeSwitchingBack = updateCount
        await viewModel.expandOrCollapse(may, for: .daily)

        #expect(viewModel.expandedMonth(for: .daily) == may)
        #expect(updateCount > updatesBeforeSwitchingBack)
        cancellable.cancel()
    }

    @Test("Monthly cache stores playable game payloads")
    func monthlyCacheStoresPlayablePayloads() {
        let directory = FileManager.default.temporaryDirectory
            .appendingPathComponent("ArchiveViewModelTests-\(UUID().uuidString)", isDirectory: true)
        let cache = CacheService(cacheDirectory: directory)
        let month = ArchiveMonth(year: 2026, month: 6)
        let daily = makePuzzle(id: "cached-daily", date: "2026-06-13")
        let weekly = makePuzzle(id: "cached-weekly", date: "2026-06-07")
        let backword = makeBackword(id: "cached-backword", date: "2026-06-13")
        let anagram = makeAnagram(id: "cached-anagram", date: "2026-06-12")
        let decifr = DecifrDailyPuzzle(date: "2026-06-13", answer: "LETTER")

        cache.saveDecifrArchive([decifr], for: month)
        cache.saveDailyArchive([daily], for: month)
        cache.saveWeeklyArchive([weekly], for: month)
        cache.saveBackwordArchive([backword], for: month)
        cache.saveAnagramArchive([anagram], for: month)

        #expect(cache.loadDailyArchive(for: month)?.map(\.id) == ["cached-daily"])
        #expect(cache.loadWeeklyArchive(for: month)?.map(\.id) == ["cached-weekly"])
        #expect(cache.loadBackwordArchive(for: month)?.map(\.id) == ["cached-backword"])
        #expect(cache.loadAnagramArchive(for: month)?.map(\.id) == ["cached-anagram"])
        #expect(cache.loadDecifrArchive(for: month) == [decifr])
    }
}

@MainActor
private final class MockArchiveDataSource: ArchiveDataProviding {
    private let months: [ArchiveMonth]
    private let currentMonth: ArchiveMonth
    private var content: [ArchiveMonthKey: ArchiveMonthContent] = [:]

    private(set) var loadedMonths: Set<ArchiveMonthKey> = []
    private(set) var availableMonthPolicies: [ArchiveLoadPolicy] = []
    private(set) var loadedMonthPolicies: [ArchiveMonthKey: ArchiveLoadPolicy] = [:]

    var monthLoadPolicies: [ArchiveLoadPolicy] {
        Array(loadedMonthPolicies.values)
    }

    init(
        currentMonth: ArchiveMonth,
        olderMonth: ArchiveMonth = ArchiveMonth(year: 2026, month: 5),
        additionalOlderMonth: ArchiveMonth? = nil
    ) {
        self.currentMonth = currentMonth
        self.months = ([currentMonth, olderMonth] + [additionalOlderMonth].compactMap { $0 }).sorted(by: >)

        content[ArchiveMonthKey(type: .decifr, month: currentMonth)] = ArchiveMonthContent(
            decifrPuzzles: [DecifrDailyPuzzle(date: "2026-06-13", answer: "LETTER")]
        )
        content[ArchiveMonthKey(type: .backword, month: currentMonth)] = ArchiveMonthContent(
            backwordWords: [makeBackword(id: "backword-current", date: "2026-06-13")]
        )
        content[ArchiveMonthKey(type: .daily, month: currentMonth)] = ArchiveMonthContent(
            dailyPuzzles: [makePuzzle(id: "daily-current", date: "2026-06-13")]
        )
        content[ArchiveMonthKey(type: .anagram, month: currentMonth)] = ArchiveMonthContent(
            anagramPuzzles: [makeAnagram(id: "anagram-current", date: "2026-06-12")]
        )
        content[ArchiveMonthKey(type: .weekly, month: currentMonth)] = ArchiveMonthContent(
            weeklyPuzzles: [makePuzzle(id: "weekly-current", date: "2026-06-07")]
        )

        for month in months where month != currentMonth {
            content[ArchiveMonthKey(type: .decifr, month: month)] = ArchiveMonthContent(
                decifrPuzzles: [DecifrDailyPuzzle(date: month.startDateString, answer: "PLANET")]
            )
            content[ArchiveMonthKey(type: .daily, month: month)] = ArchiveMonthContent(
                dailyPuzzles: [makePuzzle(id: "daily-\(month.key)", date: month.startDateString)]
            )
            content[ArchiveMonthKey(type: .weekly, month: month)] = ArchiveMonthContent(
                weeklyPuzzles: [makePuzzle(id: "weekly-\(month.key)", date: month.startDateString)]
            )
            content[ArchiveMonthKey(type: .backword, month: month)] = ArchiveMonthContent(
                backwordWords: [makeBackword(id: "backword-\(month.key)", date: month.startDateString)]
            )
            content[ArchiveMonthKey(type: .anagram, month: month)] = ArchiveMonthContent(
                anagramPuzzles: [makeAnagram(id: "anagram-\(month.key)", date: month.startDateString)]
            )
        }
    }

    func availableMonths(for type: ArchiveGameType, policy: ArchiveLoadPolicy) async -> [ArchiveMonth] {
        availableMonthPolicies.append(policy)
        return months
    }

    func loadMonth(
        _ month: ArchiveMonth,
        for type: ArchiveGameType,
        policy: ArchiveLoadPolicy
    ) async -> ArchiveMonthContent {
        let key = ArchiveMonthKey(type: type, month: month)
        loadedMonths.insert(key)
        loadedMonthPolicies[key] = policy
        return content[key] ?? ArchiveMonthContent()
    }

    func loadPolicy(for key: ArchiveMonthKey) -> ArchiveLoadPolicy? {
        loadedMonthPolicies[key]
    }
}

private func makeBackword(id: String, date: String) -> BackwordWord {
    BackwordWord(id: id, date: date, word: "CASTLE", clue: "CHESS")
}

private func makePuzzle(id: String, date: String) -> Puzzle {
    let clue = Clue(
        id: 0,
        direction: .across,
        number: 1,
        text: "Two-letter test answer",
        hint: "First two letters",
        answer: "AB",
        startRow: 0,
        startCol: 0,
        length: 2
    )

    return Puzzle(
        id: id,
        puzzleNumber: 1,
        date: date,
        size: 2,
        cells: [
            [
                CellData(letter: "A", clueNumber: 1, acrossClueId: 0, downClueId: nil),
                CellData(letter: "B", clueNumber: nil, acrossClueId: 0, downClueId: nil),
            ],
            [
                CellData(letter: nil, clueNumber: nil, acrossClueId: nil, downClueId: nil),
                CellData(letter: nil, clueNumber: nil, acrossClueId: nil, downClueId: nil),
            ],
        ],
        clues: [clue]
    )
}

private func makeAnagram(id: String, date: String) -> AnagramPuzzle {
    AnagramPuzzle(
        id: id,
        date: date,
        puzzleNumber: 1,
        schemaVersion: 1,
        answer: "TRIANGLE",
        acceptedAnswers: ["INTEGRAL"],
        initialScramble: "RAGTLINE"
    )
}
