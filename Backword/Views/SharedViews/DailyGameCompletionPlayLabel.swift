import SwiftUI

struct DailyGameCompletionPlayLabel<Logo: View>: View {
    let gameName: String
    @ViewBuilder let logo: () -> Logo

    var body: some View {
        let artwork = logo()
        VStack(spacing: AppLayout.homeDailyCelebrationRowSpacing) {
            ViewThatFits(in: .horizontal) {
                artwork
                artwork.dynamicTypeSize(...AppLayout.gameMaximumDynamicTypeSize)
            }
            .accessibilityHidden(true)

            Text("Play now")
                .font(AppFont.caption())
                .multilineTextAlignment(.center)
                .modifier(DailyCompletionWhiteForeground())
        }
        .padding(.horizontal, AppLayout.dailyCompletionChevronLaneWidth)
        .padding(.vertical, AppLayout.homeDailyCelebrationRowSpacing)
        .frame(maxWidth: .infinity, minHeight: AppLayout.minimumTouchTarget)
        .overlay(alignment: .trailing) {
            DailyCompletionChevron()
        }
        .padding(.horizontal, AppLayout.dailyCompletionChevronInset)
        .contentShape(Rectangle())
        .accessibilityLabel(Text("Play \(gameName)"))
    }
}
