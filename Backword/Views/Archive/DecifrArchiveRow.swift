import SwiftUI

struct DecifrArchiveRow: View {
    @EnvironmentObject private var accountService: AccountService
    @EnvironmentObject private var decifrService: DecifrService

    let puzzle: DecifrDailyPuzzle
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: AppLayout.screenPadding) {
                    details.fixedSize(horizontal: true, vertical: false)
                    Spacer()
                    status.fixedSize(horizontal: true, vertical: false)
                }
                VStack(alignment: .leading, spacing: AppLayout.backwordLetterCellSpacing) {
                    details
                    status.frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
            .padding(.horizontal, AppLayout.screenPadding)
            .padding(.vertical, AppLayout.statsHistoryRowInset)
            .background(Color.appSurface)
            .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
        .buttonStyle(.plain)
    }

    private var details: some View {
        let date = DateFormatting().formatter.date(from: puzzle.date)
        return VStack(alignment: .leading, spacing: AppLayout.settingsAccountTextSpacing) {
            Text(date?.formatted(.dateTime.weekday(.wide).month(.abbreviated).day()) ?? puzzle.date)
                .font(AppFont.body())
                .foregroundStyle(Color.appTextPrimary)
            if puzzle.date == ContentReleaseCalendar().dailyDateString {
                Text("TODAY")
                    .font(AppFont.caption())
                    .foregroundStyle(Color.decifrRightPlace)
            }
        }
    }

    private var status: some View {
        let entry = decifrService.archiveHistoryEntry(account: accountService.userID, puzzle: puzzle)
        return StatusLabelView(status: .decifrStatus(for: entry))
    }
}
