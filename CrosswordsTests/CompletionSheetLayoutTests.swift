import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Completion sheet initial layout")
struct CompletionSheetLayoutTests {
    @Test("Share result and the available game buttons appear above the countdown",
          arguments: [[DailyCompletionAction](), [.play(.anagram)], [.archive, .proCrossword]])
    func controlsAreAboveCountdown(actions: [DailyCompletionAction]) throws {
        let result = PuzzleShareResult(
            game: .backword, issueNumber: 20, date: "2026-10-20", outcome: "SOLVED",
            score: 5, streak: 1, totalGamesSolved: 1, ratingTier: "Novice",
            ratingPoints: 5, ratingMaxPoints: 140,
            primaryStat: .init(label: "ATTEMPTS", value: "1 / 5"), timeStat: nil
        )
        let navigation = actions.isEmpty ? nil : DailyCompletionNavigation(actions: { actions }, open: { _ in })
        let size = CGSize(width: 390, height: 800)
        let host = UIHostingController(rootView:
            GameCompletionControls(result: result) {
                Text("Next Backword in")
                    .background(CompletionLayoutMarker(id: "countdown"))
            }
            .background(CompletionLayoutMarker(id: "controls"))
            .environment(\.dailyCompletionNavigation, navigation)
            .environment(\.dynamicTypeSize, .large)
        )
        let shareHeight = UIHostingController(rootView:
            PuzzleResultShareButton(result: result)
                .padding(.horizontal, AppLayout.screenPadding)
                .environment(\.dynamicTypeSize, .large)
        ).sizeThatFits(in: size).height
        let navigationHeight = navigation.map { navigation in
            UIHostingController(rootView:
                DailyGameCompletionActions()
                    .environment(\.dailyCompletionNavigation, navigation)
                    .environment(\.dynamicTypeSize, .large)
            ).sizeThatFits(in: size).height
        } ?? 0

        try withLaidOutHostingController(host, size: size) {
            let countdown = try #require(marker("countdown", in: host.view))
            let controls = try #require(marker("controls", in: host.view))
            let countdownTop = countdown.convert(countdown.bounds, to: controls).minY
            #expect(countdownTop >= shareHeight + navigationHeight + AppLayout.dailyCompletionCardSpacing - 1)
        }
    }

    @Test("Quick Crossword history shows the 14 release dates, scores, and on-time solve times")
    func dailyCrosswordHistory() throws {
        let now = try #require(Calendar.current.date(from: DateComponents(year: 2026, month: 10, day: 26, hour: 12)))
        let releaseCalendar = ContentReleaseCalendar(now: now)
        var solved = UserProgress(puzzleId: "today", size: 9, puzzleDate: "2026-10-26", isWeekly: false)
        solved.completedAt = now
        solved.activePlayMilliseconds = 65_000
        var lateSolve = UserProgress(puzzleId: "archive", size: 9, puzzleDate: "2026-10-25", isWeekly: false)
        lateSolve.completedAt = now
        lateSolve.activePlayMilliseconds = 50_000
        var rating = OverallRating()
        rating.dailyScores = [
            DailyScore(date: "2026-10-26", dailyCrossword: 4, weeklyCrossword: nil, backword: 0),
            DailyScore(date: "2026-10-24", dailyCrossword: 2, weeklyCrossword: nil, backword: 0)
        ]

        let rows = DailyCrosswordStatsHistory.make(
            rating: rating, progressRecords: [solved, lateSolve], releaseCalendar: releaseCalendar
        )
        try #require(rows.count == 14)
        #expect(rows.map(\.dateStr) == (13...26).reversed().map { "2026-10-\($0)" })
        #expect(rows.filter(\.isToday).map(\.dateStr) == ["2026-10-26"])
        #expect(rows.map(\.score) == [4, 0, 2] + Array(repeating: 0, count: 11))
        #expect(rows.compactMap(\.solveTime) == [65])
        #expect(rows.filter(\.isSolved).map(\.dateStr) == ["2026-10-26"])

        func fittedHeight(for rows: [CrosswordStatsHistoryRow]) -> CGFloat {
            UIHostingController(rootView:
                CrosswordStatsHistoryView(rows: rows).environment(\.dynamicTypeSize, .large)
            ).sizeThatFits(in: CGSize(width: 390, height: 1_000)).height
        }
        #expect(fittedHeight(for: rows) >= fittedHeight(for: []) + 14 * AppLayout.minimumTouchTarget)
    }

    @Test("Midword lays out its history before the answer animation starts",
          arguments: [false, true], [false, true])
    func midwordHistoryIsPresentImmediately(won: Bool, reduceMotion: Bool) throws {
        let puzzle = MidwordPuzzle(
            id: "layout", date: "2026-10-20", puzzleNumber: 20,
            firstWord: "BANK", secondWord: "BOOK", answer: "NOTE", alternatives: []
        )
        var progress = MidwordProgress(date: puzzle.date)
        progress.guesses = won ? ["NOTE"] : ["MORE", "SOME", "TONE", "NAME", "WORD"]
        progress.won = won
        progress.completedAt = .now

        func sheet(rows: [MidwordStatsHistoryRow]) -> some View {
            MidwordStatsView(
                puzzle: puzzle, progress: progress, showsCompletion: true,
                previewHistory: MidwordStatsHistory(
                    rows: rows, currentStreak: 0, bestStreak: 0,
                    totalSolved: 0, timeDistribution: [:]
                )
            )
        }
        let rows = (0..<14).map { index in
            MidwordStatsHistoryRow(
                dateStr: "row-\(index)", date: .now, isToday: false,
                score: 0, elapsedSeconds: nil, outcome: .unplayed
            )
        }
        let empty = try initialScrollSize(sheet(rows: []), reduceMotion: reduceMotion)
        let populated = try initialScrollSize(sheet(rows: rows), reduceMotion: reduceMotion)

        // This synchronous measurement never waits for any reveal task or delay.
        #expect(populated.height > empty.height + 14 * 30)
        #expect(populated.width <= 390.5)
    }

    @Test("Anagram lays out its history before the answer animation starts",
          arguments: [AnagramProgress.Outcome.solved, .gaveUp], [false, true])
    func anagramHistoryIsPresentImmediately(outcome: AnagramProgress.Outcome, reduceMotion: Bool) throws {
        let puzzle = AnagramPuzzle(
            id: "layout", date: "2026-10-20", puzzleNumber: 20, schemaVersion: 1,
            answer: "TRIANGLE", acceptedAnswers: [], initialScramble: "RAGTLINE"
        )
        var progress = AnagramProgress(puzzle: puzzle)
        progress.outcome = outcome
        progress.completedAt = .now
        progress.elapsedSecondsAtCompletion = 45
        let completion = AnagramCompletion(puzzle: puzzle, progress: progress)

        func sheet(rows: [AnagramStatsHistoryRow]) -> some View {
            AnagramStatsView(
                previewHistory: AnagramStatsHistory(
                    rows: rows, currentStreak: 0, bestStreak: 0,
                    totalSolved: 0, averageSolveTime: "—"
                ),
                completion: completion
            )
        }
        let rows = (0..<14).map { index in
            AnagramStatsHistoryRow(
                dateStr: "row-\(index)", date: .now, isToday: false,
                score: 0, solveTime: nil, outcome: .unplayed
            )
        }
        let empty = try initialScrollSize(sheet(rows: []), reduceMotion: reduceMotion)
        let populated = try initialScrollSize(sheet(rows: rows), reduceMotion: reduceMotion)

        #expect(populated.height > empty.height + 14 * 30)
        #expect(populated.width <= 390.5)
    }

    private func initialScrollSize<Content: View>(_ content: Content, reduceMotion: Bool) throws -> CGSize {
        let host = UIHostingController(rootView: content
            .environmentObject(OverallRatingService(rating: OverallRating()))
            .environmentObject(StoreService())
            // SwiftUI exposes a writable override for tests; the system value is read-only.
            .environment(\._accessibilityReduceMotion, reduceMotion)
            .environment(\.dynamicTypeSize, .large)
        )
        return try withLaidOutHostingController(host, size: CGSize(width: 390, height: 800)) {
            try #require(scrollView(in: host.view)).contentSize
        }
    }

    private func scrollView(in view: UIView) -> UIScrollView? {
        if let scroll = view as? UIScrollView { return scroll }
        return view.subviews.lazy.compactMap { scrollView(in: $0) }.first
    }

    private func marker(_ id: String, in view: UIView) -> UIView? {
        if view.accessibilityIdentifier == id { return view }
        return view.subviews.lazy.compactMap { marker(id, in: $0) }.first
    }
}

private struct CompletionLayoutMarker: UIViewRepresentable {
    let id: String

    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.accessibilityIdentifier = id
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {}
}
