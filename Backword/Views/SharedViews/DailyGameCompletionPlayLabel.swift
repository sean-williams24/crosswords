import SwiftUI

struct DailyGameCompletionPlayLabel: View {
    let game: DailyChallengeGame

    var body: some View {
        VStack(spacing: AppLayout.homeDailyCelebrationRowSpacing) {
            let logo = HomeDailyChallengeCelebrationLogo(game: game, style: .completion)
            ViewThatFits(in: .horizontal) {
                logo
                logo.dynamicTypeSize(...AppLayout.gameMaximumDynamicTypeSize)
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
            Image(systemName: "chevron.forward")
                .font(AppFont.dailyCompletionChevron)
                .dynamicTypeSize(.large)
                .modifier(DailyCompletionWhiteForeground())
                .frame(width: AppLayout.dailyCompletionChevronLaneWidth, alignment: .trailing)
                .accessibilityHidden(true)
        }
        .padding(.horizontal, AppLayout.profileDailyRowHorizontalPadding)
        .background(DailyHomeCardBackground(game: game))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        .contentShape(Rectangle())
        .accessibilityLabel(Text("Play \(game.displayName)"))
    }
}

private struct DailyCompletionWhiteForeground: ViewModifier {
    func body(content: Content) -> some View {
        content
            .foregroundStyle(Color.appOnAccent)
            .shadow(color: .dailyCompletionForegroundShadow, radius: AppLayout.dailyCompletionForegroundShadowRadius)
    }
}
