import SwiftUI

struct HomeDailyChallengeMarker: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric private var width: CGFloat
    @ScaledMetric private var height = AppLayout.homeDailyMarkerHeight
    @ScaledMetric private var cornerRadius = AppLayout.homeDailyMarkerCornerRadius
    @ScaledMetric private var minimumUnfilledWidth = AppLayout.homeDailyMarkerMinimumUnfilledWidth
    @State private var scale: CGFloat = 1
    let progress: DailyChallengeGameProgress
    let celebrationID: Int

    init(progress: DailyChallengeGameProgress, celebrationID: Int = 0,
         width: CGFloat = AppLayout.homeDailyMarkerWidth) {
        self.progress = progress
        self.celebrationID = celebrationID
        _width = ScaledMetric(wrappedValue: width)
    }

    var body: some View {
        GeometryReader { geometry in
            ZStack(alignment: .leading) {
                if progress.isFinished {
                    markerFill
                } else if progress.state == .inProgress, let fraction = progress.fillFraction {
                    markerFill
                        .frame(width: Self.partialFillWidth(
                            availableWidth: geometry.size.width,
                            fraction: fraction,
                            minimumUnfilledWidth: minimumUnfilledWidth
                        ))
                        .animation(reduceMotion ? nil : .easeOut(duration: 0.25), value: fraction)
                }
                RoundedRectangle(cornerRadius: cornerRadius)
                    .strokeBorder(progress.state == .notStarted ? Color.appTextSecondary : progress.game.homeProgressColor,
                                  lineWidth: AppLayout.homeDailyMarkerBorderWidth)
            }
            .clipShape(RoundedRectangle(cornerRadius: cornerRadius))
        }
        .frame(width: width, height: height)
        .scaleEffect(x: 1, y: scale)
        .offset(y: scale > 1 ? -AppLayout.homeDailyMarkerCelebrationLift : 0)
        .shadow(color: progress.game.homeProgressColor.opacity(scale > 1 ? 0.6 : 0),
                radius: AppLayout.homeDailyMarkerCelebrationGlow)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(progress.accessibilityLabel)
        .task(id: reduceMotion ? 0 : celebrationID) {
            scale = 1
            guard celebrationID > 0, !reduceMotion else { return }
            let index = DailyChallengeGame.allCases.firstIndex(of: progress.game) ?? 0
            do {
                try await Task.sleep(for: .milliseconds(index * 90))
                withAnimation(.easeOut(duration: 0.2)) { scale = AppLayout.homeDailyMarkerCelebrationScale }
                try await Task.sleep(for: .milliseconds(230))
                withAnimation(.easeInOut(duration: 0.3)) { scale = 1 }
            } catch {
                scale = 1
            }
        }
    }

    @ViewBuilder
    private var markerFill: some View {
        if progress.game == .crossword {
            QuickCrosswordCardBackground(cornerRadius: 0)
        } else {
            progress.game.homeProgressColor
        }
    }

    static func partialFillWidth(
        availableWidth: CGFloat, fraction: Double, minimumUnfilledWidth: CGFloat
    ) -> CGFloat {
        let width = max(0, availableWidth)
        return min(width * CGFloat(max(0, min(fraction, 1))), max(0, width - minimumUnfilledWidth))
    }
}
