import SwiftUI

struct CrosswordStatsView: View {
    @EnvironmentObject var statsService: StatsService
    @EnvironmentObject var ratingService: OverallRatingService
    let isWeekly: Bool
    let isPro: Bool
    var onDismiss: (() -> Void)? = nil

    private var category: RatingGameCategory {
        isWeekly ? .weeklyCrossword : .dailyCrossword
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                RatingBarView(
                    rating: ratingService.rating,
                    isPro: isPro,
                    category: category
                )
                .padding(.top, 20)
                .padding(.horizontal, AppLayout.screenPadding)
                .padding(.bottom, 10)

                ScrollView(showsIndicators: false) {
                    statsContent
                        .padding(.top, 20)
                        .padding(.bottom, 40)
                }
            }
            .background(AppBackgroundGradient())
            .safeAreaInset(edge: .bottom, spacing: 0) {
                StatsHomeBar(onBackToGame: { onDismiss?() })
            }
            .navigationTitle(isWeekly ? "Weekly Crossword Stats" : "Quick Crossword Stats")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
        }
        .onAppear {
            ratingService.refresh()
        }
    }

    private var statsContent: some View {
        let weeklyHistory = isWeekly ? WeeklyCrosswordStatsHistory.make(
            rating: ratingService.rating,
            progressRecords: UserProgress.loadAll()
        ) : nil
        let recentRows = weeklyHistory?.last14Days ?? ratingService.dailyCrosswordHistory

        return VStack(spacing: 28) {
            StatsView(
                stats: statsService.stats,
                isWeekly: isWeekly,
                displayedAverageTime: CrosswordSolveTimeSummary.displayedAverageTime(from: recentRows)
            )
            .padding(.horizontal, AppLayout.screenPadding)

            CrosswordStatsHistoryView(rows: recentRows)
            if let weeklyHistory {
                CrosswordStatsHistoryView(title: "PREVIOUS GAMES", rows: weeklyHistory.previousGames)
            }
        }
    }
}

#Preview {
    CrosswordStatsView(isWeekly: false, isPro: false) { }
        .environmentObject(CrosswordStatsView.mockStatsService)
        .environmentObject(CrosswordStatsView.mockRatingService)
}

#Preview("Weekly") {
    CrosswordStatsView(isWeekly: true, isPro: true) { }
        .environmentObject(CrosswordStatsView.mockStatsService)
        .environmentObject(CrosswordStatsView.mockRatingService)
}

private extension CrosswordStatsView {
    static var mockStatsService: StatsService { mockService }
    static var mockService: StatsService {
        var mockStats = UserStats()
        mockStats.currentStreak = 3
        mockStats.longestStreak = 7
        mockStats.totalCompleted = 12
        mockStats.averageTimeSeconds = 6486.0
        mockStats.lastCompletedDate = Calendar.current.date(byAdding: .day, value: -1, to: Date())
        mockStats.history = [
            PuzzleResult(puzzleId: "1", date: Calendar.current.date(byAdding: .day, value: -1, to: Date())!, timeSeconds: 5320, hintsUsed: 0, isWeekly: true),
            PuzzleResult(puzzleId: "2", date: Calendar.current.date(byAdding: .day, value: -2, to: Date())!, timeSeconds: 8410, hintsUsed: 1, isWeekly: true),
            PuzzleResult(puzzleId: "3", date: Calendar.current.date(byAdding: .day, value: -3, to: Date())!, timeSeconds: 290, hintsUsed: 0),
            PuzzleResult(puzzleId: "4", date: Calendar.current.date(byAdding: .day, value: -4, to: Date())!, timeSeconds: 370, hintsUsed: 2),
            PuzzleResult(puzzleId: "5", date: Calendar.current.date(byAdding: .day, value: -5, to: Date())!, timeSeconds: 330, hintsUsed: 0),
            PuzzleResult(puzzleId: "6", date: Calendar.current.date(byAdding: .day, value: -6, to: Date())!, timeSeconds: 355, hintsUsed: 0),
            PuzzleResult(puzzleId: "7", date: Calendar.current.date(byAdding: .day, value: -7, to: Date())!, timeSeconds: 400, hintsUsed: 1),
            PuzzleResult(puzzleId: "8", date: Calendar.current.date(byAdding: .day, value: -8, to: Date())!, timeSeconds: 315, hintsUsed: 0),
            PuzzleResult(puzzleId: "9", date: Calendar.current.date(byAdding: .day, value: -9, to: Date())!, timeSeconds: 360, hintsUsed: 0),
            PuzzleResult(puzzleId: "10", date: Calendar.current.date(byAdding: .day, value: -10, to: Date())!, timeSeconds: 390, hintsUsed: 2)
        ]
        let mockService = StatsService()
        mockService.stats = mockStats
        return mockService
    }

    static var mockRatingService: OverallRatingService {
        var r = OverallRating()
        // Only score days that also have times in the history (days 1–10 above)
        let dailyScores = [0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 0, 0, 0]
        for (i, score) in dailyScores.enumerated() {
            guard score > 0,
                  let dateString = ContentReleaseCalendar().dailyDateString(offsetByDays: -i) else { continue }
            r.upsertDailyCrossword(score: score, date: dateString)
        }
        return OverallRatingService(rating: r)
    }
}
