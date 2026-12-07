import SwiftUI

struct DeduceStatsSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ObservedObject var day: DeduceDayViewModel
    @ObservedObject var game: SixfoldViewModel
    let isCompletion: Bool
    let onHome: () -> Void

    @State private var animates = false

    var body: some View {
        let stats = DeduceStats(history: day.history)
        NavigationStack {
            ScrollView {
                VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
                    if isCompletion { result }
                    scoreBar(stats.rollingScore)
                    StatsView(deduce: stats)
                    GuessDistributionView(
                        counts: stats.guessDistribution,
                        highlightGuessCount: isCompletion && game.outcome == .won ? game.guesses.count : nil,
                        animatesBars: animates || reduceMotion, guessLimit: SixfoldViewModel.attemptLimit,
                        accentColor: .sixfoldRightPlace, highlightColor: .sixfoldRightPlace, showsEmptyBins: true
                    )
                    GuessStatsHistoryView(rows: stats.rows, accentColor: .sixfoldRightPlace)
                }
                .padding(AppLayout.screenPadding)
            }
            .background(Color.appBackground.ignoresSafeArea())
            .safeAreaInset(edge: .bottom, spacing: 0) {
                StatsHomeBar(onBackToGame: { dismiss() }, action: isCompletion ? onHome : nil)
            }
            .navigationTitle(isCompletion ? "" : "Deduce Stats")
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
            TimelineView(.periodic(from: .now, by: 1)) { context in
                VStack {
                    Text("NEXT DEDUCE IN")
                        .font(AppFont.caption())
                        .foregroundStyle(Color.sixfoldRightPlace)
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
        let maximum = OverallRating.windowDays * DeduceDailyPuzzle.points(forWinningGuess: 1)
        return VStack(alignment: .trailing) {
            RatingProgressTrack(
                fraction: Double(points) / Double(maximum),
                style: .detailed(markerColor: .sixfoldRightPlace, pulses: false, markerAnimationDelay: 0),
                animates: animates || reduceMotion, accentColor: .sixfoldRightPlace
            )
            Text("\(points)/\(maximum)")
                .font(AppFont.caption())
                .foregroundStyle(Color.sixfoldRightPlace)
                .monospacedDigit()
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("14-day Deduce score")
        .accessibilityValue("\(points) of \(maximum) points")
    }
}
