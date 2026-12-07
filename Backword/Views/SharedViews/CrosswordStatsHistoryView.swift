import SwiftUI

struct CrosswordStatsHistoryView: View {
    var title = "LAST 14 DAYS"
    let rows: [CrosswordStatsHistoryRow]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(AppFont.clueLabel(12))
                .foregroundStyle(Color.appAccent)
                .tracking(2)
                .padding(.horizontal, AppLayout.screenPadding)

            VStack(spacing: 0) {
                columnHeadings
                Divider().background(Color.appGridLine)

                ForEach(rows, id: \.dateStr) { row in
                    historyRow(row)
                    if row.dateStr != rows.last?.dateStr {
                        Divider().background(Color.appGridLine.opacity(0.5))
                    }
                }
            }
            .background(Color.appSurface)
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
    }

    private var columnHeadings: some View {
        HStack(spacing: 0) {
            Text("Date").frame(maxWidth: .infinity, alignment: .leading)
            Text("Score").frame(width: AppLayout.statsHistoryScoreColumnWidth)
            Text("Time").frame(width: AppLayout.statsHistoryTimeColumnWidth)
        }
        .font(AppFont.clueLabel(10))
        .foregroundStyle(Color.appTextSecondary)
        .tracking(1)
        .padding(.leading, AppLayout.statsHistoryRowInset)
        .padding(.vertical, 8)
    }

    private func historyRow(_ row: CrosswordStatsHistoryRow) -> some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 1) {
                Text(Self.dateFormatter.string(from: row.date))
                    .font(AppFont.body(13))
                    .foregroundStyle(row.isToday ? Color.appAccent : Color.appTextPrimary)
                if row.isToday {
                    status("TODAY", color: .appAccent)
                }
                if row.isSolved {
                    status("SOLVED", color: .solvedGold)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            ScoreChipView(score: row.score)
                .frame(width: AppLayout.statsHistoryScoreColumnWidth)

            Group {
                if let time = row.solveTime {
                    Text(time.formattedTimeHHMMSS)
                        .font(AppFont.body(13))
                        .foregroundStyle(Color.solvedGold)
                        .monospacedDigit()
                } else {
                    Text("–")
                        .font(AppFont.clueLabel(12))
                        .foregroundStyle(Color.appTextSecondary.opacity(0.3))
                }
            }
            .frame(width: AppLayout.statsHistoryTimeColumnWidth)
        }
        .padding(.leading, AppLayout.statsHistoryRowInset)
        .padding(.vertical, 10)
    }

    private func status(_ title: String, color: Color) -> some View {
        Text(title)
            .font(AppFont.clueLabel(9))
            .foregroundStyle(color)
            .tracking(1)
    }

    private static let dateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "EEE, MMM d"
        return formatter
    }()
}
