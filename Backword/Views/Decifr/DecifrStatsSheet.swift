import SwiftUI

struct DecifrStatsSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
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
                    if isCompletion { result }
                    scoreBar(stats.rollingScore)
                    StatsView(decifr: stats)
                    GuessDistributionView(
                        counts: stats.guessDistribution,
                        highlightGuessCount: isCompletion && game.outcome == .won ? game.guesses.count : nil,
                        animatesBars: animates || reduceMotion, guessLimit: DecifrViewModel.attemptLimit,
                        accentColor: .decifrRightPlace, highlightColor: .decifrRightPlace, showsEmptyBins: true
                    )
                    GuessStatsHistoryView(rows: stats.rows, accentColor: .decifrRightPlace)
                }
                .padding(AppLayout.screenPadding)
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
            withAnimation(.easeOut) { animates = true }
        }
    }

    private var result: some View {
        VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
            Text(game.outcome == .won ? "Solved!" : "Not this time")
                .font(AppFont.header())
                .accessibilityAddTraits(.isHeader)
            if let summary = game.result {
                Text(summary).font(AppFont.body())
            }
            if let score = game.dailyScore {
                Text("\(score) / 5 points").font(AppFont.caption())
            }
            DailyGameCompletionActions()
            TimelineView(.periodic(from: .now, by: 1)) { context in
                VStack {
                    Text("NEXT DECIFR IN")
                        .font(AppFont.caption())
                        .foregroundStyle(Color.decifrRightPlace)
                    Text(BackwordCountdownText.value(at: context.date))
                        .font(AppFont.header())
                        .monospacedDigit()
                }
                .accessibilityElement(children: .combine)
            }
        }
        .multilineTextAlignment(.center)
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
