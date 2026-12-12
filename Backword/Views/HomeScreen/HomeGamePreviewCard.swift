import SwiftUI

struct HomeGamePreviewCard<Identity: View, Issue: View, Status: View, Streak: View, CompletionDetails: View>: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.homeCardFillsProposedHeight) private var fillsProposedHeight
    @Environment(\.layoutDirection) private var layoutDirection

    let game: HomeGamesLayout.Game
    let minimumHeight: CGFloat
    var score: Int? = nil
    var backgroundColorScheme: ColorScheme? = nil
    @ViewBuilder var identity: () -> Identity
    @ViewBuilder var issue: () -> Issue
    @ViewBuilder var status: () -> Status
    @ViewBuilder var streak: () -> Streak
    @ViewBuilder var completionDetails: () -> CompletionDetails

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
                    completionDetails()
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
        HomeGameCardHeading(alignment: alignment, usesLogo: game == .backword || game == .midword) {
            identity()
        } issue: {
            issue()
        }
    }

    private var footer: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                status()
                streak()
                if result.isVisible {
                    Spacer(minLength: AnagramHomeCardLayout.identitySpacing)
                    result
                }
            }

            VStack(alignment: .leading, spacing: AnagramHomeCardLayout.identitySpacing) {
                HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                    status()
                    streak().fixedSize()
                }
                if result.isVisible {
                    result.frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
        }
    }

    private var stackedCard: some View {
        HomeGameCardContent(minimumHeight: minimumHeight) {
            heading(alignment: .center)
        } details: {
            VStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                completionDetails()
                HomeGameCardFooter(spacing: AnagramHomeCardLayout.statsSpacing) {
                    EmptyView()
                } status: {
                    status()
                } issue: {
                    result
                }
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

    private var result: HomeGameCardResult {
        HomeGameCardResult(game: game, score: score, backgroundColorScheme: backgroundColorScheme ?? colorScheme)
    }
}

extension HomeGamePreviewCard where CompletionDetails == EmptyView {
    init(
        game: HomeGamesLayout.Game,
        minimumHeight: CGFloat,
        score: Int? = nil,
        @ViewBuilder identity: @escaping () -> Identity,
        @ViewBuilder issue: @escaping () -> Issue,
        @ViewBuilder status: @escaping () -> Status,
        @ViewBuilder streak: @escaping () -> Streak
    ) {
        self.init(game: game, minimumHeight: minimumHeight, score: score,
                  identity: identity, issue: issue, status: status, streak: streak,
                  completionDetails: { EmptyView() })
    }
}
