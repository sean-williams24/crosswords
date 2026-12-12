import SwiftUI

struct HomeGamePreviewCard<Identity: View, Issue: View, Score: View, Status: View, Streak: View>: View {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.homeCardFillsProposedHeight) private var fillsProposedHeight
    @Environment(\.layoutDirection) private var layoutDirection

    let game: HomeGamesLayout.Game
    let minimumHeight: CGFloat
    @ViewBuilder var identity: () -> Identity
    @ViewBuilder var issue: () -> Issue
    @ViewBuilder var score: () -> Score
    @ViewBuilder var status: () -> Status
    @ViewBuilder var streak: () -> Streak

    var body: some View {
        if dynamicTypeSize.isAccessibilitySize {
            stackedCard
        } else {
            HomeGamePreviewLayout(
                minimumHeight: minimumHeight - 2 * AnagramHomeCardLayout.verticalPadding,
                fillsProposedHeight: fillsProposedHeight,
                layoutDirection: layoutDirection
            ) {
                VStack(alignment: .leading, spacing: AnagramHomeCardLayout.identitySpacing) {
                    heading(alignment: .leading)
                    score()
                    Spacer(minLength: AnagramHomeCardLayout.identitySpacing)
                    footer
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)

                HomeGamePreview(game: game)
            }
            .padding(.horizontal, AnagramHomeCardLayout.horizontalPadding)
            .padding(.vertical, AnagramHomeCardLayout.verticalPadding)
        }
    }

    private func heading(alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: AppLayout.homeGameTitleIssueSpacing) {
            identity()
            issue()
        }
    }

    private var footer: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                status()
                streak()
                if dimensions != nil {
                    Spacer(minLength: AnagramHomeCardLayout.identitySpacing)
                    dimensionsLabel
                }
            }

            VStack(alignment: .leading, spacing: AnagramHomeCardLayout.identitySpacing) {
                HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                    status()
                    streak().fixedSize()
                }
                if dimensions != nil {
                    dimensionsLabel.frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
        }
    }

    private var stackedCard: some View {
        HomeGameCardContent(minimumHeight: minimumHeight) {
            VStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                heading(alignment: .center)
                dimensionsLabel
            }
        } details: {
            HomeGameCardFooter(spacing: AnagramHomeCardLayout.statsSpacing) {
                score()
            } status: {
                status()
            }
        } accessory: {
            HomeGamePreview(game: game)
                .frame(height: AppLayout.homeGamePreviewStackedHeight)
        } header: {
            HomeGameCardHeader(spacing: AnagramHomeCardLayout.statsSpacing) {
                EmptyView()
            } streak: {
                streak()
            }
        }
    }

    private var dimensions: String? {
        switch game {
        case .quickCrossword: "9×9"
        case .proCrossword: "13×13"
        default: nil
        }
    }

    @ViewBuilder
    private var dimensionsLabel: some View {
        if let dimensions {
            Text(dimensions)
                .font(AppFont.caption())
                .foregroundStyle(game == .quickCrossword ? Color.dailyCardDescription : .appTextSecondary)
                .fixedSize(horizontal: true, vertical: false)
        }
    }
}
