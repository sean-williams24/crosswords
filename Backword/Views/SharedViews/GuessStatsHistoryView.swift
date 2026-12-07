import SwiftUI

struct GuessStatsHistoryView: View {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    let rows: [GuessStatsHistoryRow]
    var accentColor: Color = .appAccent

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("LAST 14 DAYS")
                .font(AppFont.clueLabel(12))
                .foregroundColor(accentColor)
                .tracking(2)
                .padding(.leading)

            VStack(spacing: 0) {
                HStack(spacing: historyColumnSpacing) {
                    Text("Date").frame(maxWidth: .infinity, alignment: .leading)
                    Text("Score")
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .frame(width: historyScoreColumnWidth, alignment: .center)
                    Text("Guesses")
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .frame(width: historyGuessesColumnWidth, alignment: .center)
                }
                .font(AppFont.clueLabel(10))
                .foregroundColor(.appTextSecondary)
                .tracking(1)
                .padding(.leading, 14)
                .padding(.trailing, dynamicTypeSize > .xxxLarge ? 14 : 0)
                .padding(.vertical, 8)

                Divider().background(Color.appGridLine)

                ForEach(Array(rows.enumerated()), id: \.element.dateStr) { index, row in
                    historyRow(row)

                    if index < rows.count - 1 {
                        Divider().background(Color.appGridLine.opacity(0.5))
                    }
                }
            }
            .background(Color.appSurface)
        }
    }

    private func historyRow(_ row: GuessStatsHistoryRow) -> some View {
        HStack(spacing: historyColumnSpacing) {
            VStack(alignment: .leading, spacing: 1) {
                Text(formatDate(row.date))
                    .font(AppFont.body(13))
                    .foregroundColor(row.isToday ? accentColor : .appTextPrimary)

                if row.isToday {
                    historyStatusLabel("TODAY", color: accentColor)
                }

                switch row.outcome {
                case .solved:
                    historyStatusLabel("SOLVED", color: .solvedGold)
                case .failed:
                    historyStatusLabel("FAILED", color: .appGaveUp)
                case .unplayed, .inProgress:
                    EmptyView()
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            ScoreChipView(score: row.score)
                .frame(width: historyScoreColumnWidth, alignment: .center)

            Group {
                if let guessCount = row.guessCount, guessCount > 0 {
                    Text("\(guessCount)")
                        .font(AppFont.body(13))
                        .foregroundColor(guessCountColor(for: row.outcome))
                        .monospacedDigit()
                } else {
                    Text("–")
                        .font(AppFont.clueLabel(12))
                        .foregroundColor(.appTextSecondary.opacity(0.3))
                }
            }
            .frame(width: historyGuessesColumnWidth, alignment: .center)
        }
        .padding(.leading, 14)
        .padding(.trailing, dynamicTypeSize > .xxxLarge ? 14 : 0)
        .padding(.vertical, 10)
    }

    private func historyStatusLabel(_ title: String, color: Color) -> some View {
        Text(title)
            .font(AppFont.clueLabel(9))
            .foregroundColor(color)
            .tracking(1)
    }

    private func guessCountColor(for outcome: GuessStatsHistoryRow.Outcome) -> Color {
        switch outcome {
        case .solved:
            return .solvedGold
        case .failed:
            return .appGaveUp
        case .unplayed, .inProgress:
            return .appTextPrimary
        }
    }

    private var historyColumnSpacing: CGFloat {
        dynamicTypeSize.isAccessibilitySize ? 8 : 4
    }

    private var historyScoreColumnWidth: CGFloat {
        dynamicTypeSize.isAccessibilitySize ? 60 : 50
    }

    private var historyGuessesColumnWidth: CGFloat {
        72
    }

    private func formatDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "EEE, MMM d"
        return formatter.string(from: date)
    }
}
