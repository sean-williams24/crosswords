import SwiftUI

struct BackwordStatsView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var ratingService: OverallRatingService
    @EnvironmentObject var storeService: StoreService
    let stats: BackwordStats
    /// When non-nil, the bar for this guess count is highlighted (used on completion)
    var highlightGuessCount: Int? = nil
    /// Injected so previews can compile; unused at runtime.
    @Binding var shouldPop: Bool
    var isCompleted = false
    var completionProgress: BackwordProgress?
    var completionWord: String?
    var completionWordIssueNumber: Int?

    @State private var animatesBars = false

    private var displayState: BackwordCompletionDisplayState {
        BackwordCompletionDisplayState.make(
            progress: completionProgress,
            isCompletion: isCompleted
        )
    }

    var body: some View {
        Group {
            if isCompleted {
                completionBody
            } else {
                statsBody
            }
        }
        .onAppear {
            ratingService.refresh()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                withAnimation(.spring(response: 0.6, dampingFraction: 0.75)) {
                    animatesBars = true
                }
            }
        }
    }

    private var ratingBarView: some View {
        RatingBarView(
            rating: ratingService.rating,
            isPro: storeService.isProUser,
            category: .backword
        )
        .padding(.horizontal, AppLayout.screenPadding)
    }

    private var statsBody: some View {
        NavigationStack {
            ZStack {
                AppBackgroundGradient()
                VStack(spacing: 0) {
                    ratingBarView
                        .padding(.top, 20)
                        .padding(.bottom, 10)
                    ScrollView(showsIndicators: false) {
                        VStack(spacing: 28) {
                            StatsView(stats: stats)
                                .padding(.horizontal, AppLayout.screenPadding)
                            distributionSection
                                .padding(.horizontal, AppLayout.screenPadding)
                            historySection
                        }
                    }
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                StatsHomeBar(foregroundColor: .appAccent, onBackToGame: { dismiss() })
            }
            .navigationTitle("Backword Stats")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
        }
    }

    private var completionBody: some View {
        ZStack {
            Color.appBackground
                .ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
                    if let title = displayState.title {
                        Text(title)
                            .font(AppFont.header(40))
                            .foregroundColor(titleColor)
                    }

                    if let completionWord {
                        if let completionGuessSummary {
                            Text(completionGuessSummary)
                                .font(AppFont.body(16))
                                .foregroundColor(.appTextSecondary)
                        }

                        BackwordCompletionWordView(
                            word: completionWord,
                            isFailed: isFailedCompletion
                        )
                    }

                    GameCompletionControls(result: shareResult) {
                        nextBackwordCountdown
                    }

                    Group {
                        ratingBarView

                        completionMessage
                        if displayState.showsStats {
                            completedStatsContent
                        }
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.top, 36)
                .padding(.bottom, 28)
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                StatsHomeBar(foregroundColor: .appAccent, onBackToGame: { dismiss() }) {
                    dismiss()
                    shouldPop = true
                }
            }
        }
    }

    private var completionGuessSummary: String? {
        guard let completionProgress, completionProgress.isComplete else { return nil }
        return BackwordCompletionText.summary(
            guessCount: completionProgress.guesses.count,
            isFailed: completionProgress.isFailed
        )
    }

    private var isFailedCompletion: Bool {
        if case .failed = displayState.titleStyle { return true }
        return false
    }

    private var shareResult: PuzzleShareResult? {
        guard let completionProgress, completionProgress.isComplete else { return nil }
        let word = BackwordWord(
            id: "share-result",
            date: completionProgress.date,
            puzzleNumber: completionWordIssueNumber,
            word: "",
            clue: ""
        )
        return PuzzleShareResult.backword(
            progress: completionProgress,
            word: word,
            stats: stats,
            rating: ratingService.rating,
            isPro: storeService.isProUser
        )
    }

    private var nextBackwordCountdown: some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            VStack(spacing: 6) {
                Text("NEXT BACKWORD IN")
                    .font(AppFont.clueLabel(12))
                    .foregroundColor(.appAccent)
                    .tracking(2)

                Text(BackwordCountdownText.value(at: context.date))
                    .font(AppFont.header(24))
                    .foregroundColor(.appTextPrimary)
                    .monospacedDigit()
            }
            .accessibilityElement(children: .combine)
        }
    }

    private var titleColor: Color {
        switch displayState.titleStyle {
        case .solved:
            return .appTextHeading
        case .finished:
            return .appCorrect
        case .failed:
            return .appGaveUp
        }
    }

    @ViewBuilder
    private var completionMessage: some View {
        if let message = displayState.message {
            Text(message)
                .font(AppFont.body())
                .foregroundColor(.appTextSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 8)
                .padding(.vertical, 24)
                .background(Color.appSurface)
                .cornerRadius(AppLayout.cardCornerRadius)
                .dynamicTypeSize(...DynamicTypeSize.accessibility2)
                .padding(.horizontal, AppLayout.screenPadding)
        }
    }

    private var completedStatsContent: some View {
        VStack(spacing: 28) {
            StatsView(stats: stats)
                .padding(.horizontal, AppLayout.screenPadding)
            distributionSection
                .padding(.horizontal, AppLayout.screenPadding)

            historySection
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
    }

    private var distributionSection: some View {
        GuessDistributionView(
            counts: Dictionary(uniqueKeysWithValues: (1...5).map { ($0, stats.count(forGuess: $0)) }),
            highlightGuessCount: highlightGuessCount,
            animatesBars: animatesBars
        )
    }

    private var historySection: some View {
        GuessStatsHistoryView(rows: BackwordStatsHistory.make(
            rating: ratingService.rating,
            progressRecords: BackwordProgress.loadAll()
        ).rows)
    }

}

// MARK: - Preview

#Preview("Has data") {
    var s = BackwordStats()
    s.record(guessCount: 1, date: "2026-04-18")
    s.record(guessCount: 2, date: "2026-04-19")
    s.record(guessCount: 2, date: "2026-04-20")
    s.record(guessCount: 3, date: "2026-04-21")
    s.record(guessCount: nil, date: "2026-04-22")
    return BackwordStatsView(
        stats: s,
        highlightGuessCount: 2,
        shouldPop: .constant(false)
    )
        .preferredColorScheme(.dark)
        .environmentObject(OverallRatingService())
        .environmentObject(StoreService())
}

#Preview("Empty") {
    BackwordStatsView(stats: BackwordStats(), shouldPop: .constant(false))
        .preferredColorScheme(.dark)
        .environmentObject(OverallRatingService())
        .environmentObject(StoreService())
}

#Preview("Finished") {
    var progress = BackwordProgress(date: "2026-04-18")
    progress.guesses = ["CASTLE"]
    progress.wonFlag = true
    progress.completedAt = Calendar.current.date(from: DateComponents(year: 2026, month: 4, day: 19))

    return BackwordStatsView(
        stats: BackwordStats(),
        highlightGuessCount: 1,
        shouldPop: .constant(false),
        isCompleted: true,
        completionProgress: progress,
        completionWord: "CASTLE"
    )
    .preferredColorScheme(.dark)
    .environmentObject(OverallRatingService())
    .environmentObject(StoreService())
}
