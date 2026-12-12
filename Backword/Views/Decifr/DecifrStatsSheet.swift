import SwiftUI

struct DecifrStatsSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var colorScheme
    @EnvironmentObject private var ratingService: OverallRatingService
    @EnvironmentObject private var storeService: StoreService
    @ObservedObject var day: DecifrDayViewModel
    @ObservedObject var game: DecifrViewModel
    let isCompletion: Bool
    let onHome: () -> Void

    @State private var animates = false

    var body: some View {
        let stats = DecifrStats(history: day.history)
        NavigationStack {
            ScrollView {
                VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
                    if isCompletion, let completion = game.completion, let puzzle = day.puzzle {
                        result(completion, puzzle: puzzle, stats: stats)
                    }
                    VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
                        scoreBar(stats.rollingScore)
                        StatsView(decifr: stats)
                        GuessDistributionView(
                            counts: stats.guessDistribution,
                            highlightGuessCount: isCompletion && game.outcome == .won ? game.guesses.count : nil,
                            animatesBars: animates, barAnimation: .easeOut, guessLimit: DecifrViewModel.attemptLimit,
                            accentColor: .decifrRightPlace, highlightColor: .decifrRightPlace, showsEmptyBins: true
                        )
                        GuessStatsHistoryView(rows: stats.rows, accentColor: .decifrRightPlace)
                    }
                    .padding(.horizontal, AppLayout.screenPadding)
                }
                .padding(.vertical, AppLayout.screenPadding)
            }
            .background(Color.appBackground.ignoresSafeArea())
            .safeAreaInset(edge: .bottom, spacing: 0) {
                StatsHomeBar(onBackToGame: { dismiss() }, action: isCompletion ? onHome : nil)
            }
            .navigationTitle(isCompletion ? "" : "Decifr Stats")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(isCompletion ? .hidden : .visible, for: .navigationBar)
        }
        .onAppear {
            animates = true
        }
    }

    private func result(_ completion: DecifrViewModel.Completion, puzzle: DecifrDailyPuzzle, stats: DecifrStats) -> some View {
        let accent = Color.decifrCompletionAccent(for: colorScheme)
        let shareResult = PuzzleShareResult.decifr(
            date: puzzle.date, issueNumber: puzzle.issueNumber, won: completion.won,
            guessCount: completion.guessCount, stats: stats, rating: ratingService.rating,
            isPro: storeService.isProUser
        )
        return VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
            DecifrCompletionHeader(completion: completion, issueNumber: puzzle.issueNumber, accent: accent)
                .padding(.horizontal, AppLayout.screenPadding)
            if let score = game.dailyScore {
                Text("\(score) / 5 points").font(AppFont.body())
            }
            GameCompletionControls(result: shareResult, foregroundColor: accent) {
                countdown(accent: accent)
            }
        }
        .multilineTextAlignment(.center)
    }

    private func countdown(accent: Color) -> some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            VStack {
                Text("NEXT DECIFR IN")
                    .font(AppFont.caption())
                    .foregroundStyle(accent)
                Text(BackwordCountdownText.value(at: context.date))
                    .font(AppFont.header())
                    .monospacedDigit()
            }
            .accessibilityElement(children: .combine)
        }
    }

    private func scoreBar(_ points: Int) -> some View {
        let maximum = OverallRating.windowDays * DecifrDailyPuzzle.points(forWinningGuess: 1)
        return VStack(alignment: .trailing) {
            RatingProgressTrack(
                fraction: Double(points) / Double(maximum),
                style: .detailed(markerColor: .decifrRightPlace, pulses: false, markerAnimationDelay: 0),
                animates: animates || reduceMotion, accentColor: .decifrRightPlace
            )
            Text("\(points)/\(maximum)")
                .font(AppFont.caption())
                .foregroundStyle(Color.decifrRightPlace)
                .monospacedDigit()
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("14-day Decifr score")
        .accessibilityValue("\(points) of \(maximum) points")
    }
}
