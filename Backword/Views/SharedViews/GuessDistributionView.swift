import SwiftUI

struct GuessDistributionView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let counts: [Int: Int]
    let highlightGuessCount: Int?
    let animatesBars: Bool
    var barAnimation: Animation = .spring(response: 0.6, dampingFraction: 0.75)
    var guessLimit = 5
    var accentColor: Color = .appAccent
    var highlightColor: Color = .appCorrect
    var showsEmptyBins = false

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("GUESS DISTRIBUTION")
                .font(AppFont.clueLabel(12))
                .foregroundColor(accentColor)
                .tracking(2)
                .lineLimit(2)
                .minimumScaleFactor(0.5)

            if !counts.values.contains(where: { $0 > 0 }) && !showsEmptyBins {
                Text("No wins yet — keep playing!")
                    .font(AppFont.body(14))
                    .foregroundColor(.appTextSecondary)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 20)
            } else {
                VStack(spacing: 10) {
                    ForEach(1...guessLimit, id: \.self) { guessNum in
                        distributionRow(guessNum: guessNum)
                    }
                }
            }
        }
        .padding(20)
        .background(Color.appSurface)
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        .overlay(
            RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                .strokeBorder(.clear)
        )
    }

    @ScaledMetric private var numberIconFrame: CGFloat = 16

    private func distributionRow(guessNum: Int) -> some View {
        let count = counts[guessNum, default: 0]
        let maxCount = max(counts.values.max() ?? 0, 1)
        let fraction = CGFloat(count) / CGFloat(maxCount)
        let isHighlighted = highlightGuessCount == guessNum
        let barColor = isHighlighted ? highlightColor : accentColor
        let gradient = LinearGradient(
            colors: [barColor.opacity(isHighlighted ? 0.8 : 0.7), barColor],
            startPoint: .leading,
            endPoint: .trailing
        )
        let revealsBars = animatesBars || reduceMotion

        return HStack(spacing: 10) {
            Text("\(guessNum)")
                .font(AppFont.clueLabel(14))
                .foregroundColor(.appTextSecondary)
                .frame(width: numberIconFrame, alignment: .center)

            GeometryReader { geo in
                let track = RoundedRectangle(cornerRadius: 4)
                let fillWidth = min(geo.size.width, max(geo.size.width * fraction, count > 0 ? 36 : 0))

                track.fill(Color.appSurface)
                    .overlay(track.strokeBorder(Color.appGridLine.opacity(0.4), lineWidth: 1))
                    .overlay(alignment: .leading) {
                        track.fill(gradient)
                            .frame(width: revealsBars ? fillWidth : 0)
                            .animation(reduceMotion ? nil : barAnimation, value: revealsBars)
                    }
                    .clipShape(track)
            }
            .frame(height: 32)

            Text("\(count)")
                .font(AppFont.clueLabel(13))
                .foregroundColor(isHighlighted ? highlightColor : .appTextSecondary)
                .frame(width: numberIconFrame, alignment: .center)
                .scaleEffect(isHighlighted ? 1.1 : 1.0)
        }
        .frame(height: 32)
    }
}
