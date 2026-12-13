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
    var appColorScheme: ColorScheme? = nil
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
            HStack(alignment: .bottom, spacing: AnagramHomeCardLayout.identitySpacing) {
                badges
                if result.isVisible {
                    Spacer(minLength: AnagramHomeCardLayout.identitySpacing)
                    result
                }
            }

            VStack(alignment: .leading, spacing: AnagramHomeCardLayout.identitySpacing) {
                badges
                if result.isVisible {
                    result.frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
        }
    }

    private var badges: some View {
        VStack(alignment: .leading, spacing: AppLayout.homeCardBadgeSpacing) {
            streak()
            status()
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private var stackedCard: some View {
        HomeGameCardContent(minimumHeight: minimumHeight, identityPosition: .top) {
            heading(alignment: .center)
        } details: {
            VStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                completionDetails()
                HomeGameCardFooter(spacing: AnagramHomeCardLayout.statsSpacing) {
                    streak()
                } status: {
                    status()
                } issue: {
                    result
                }
            }
        } accessory: {
            HomeGamePreview(game: game)
                .frame(height: AppLayout.homeGamePreviewStackedHeight)
        }
    }

    private var result: HomeGameCardResult {
        HomeGameCardResult(game: game, score: score,
                           backgroundColorScheme: backgroundColorScheme ?? colorScheme,
                           appColorScheme: appColorScheme ?? colorScheme)
    }
}

extension HomeGamePreviewCard where CompletionDetails == EmptyView {
    init(
        game: HomeGamesLayout.Game,
        minimumHeight: CGFloat,
        score: Int? = nil,
        appColorScheme: ColorScheme? = nil,
        @ViewBuilder identity: @escaping () -> Identity,
        @ViewBuilder issue: @escaping () -> Issue,
        @ViewBuilder status: @escaping () -> Status,
        @ViewBuilder streak: @escaping () -> Streak
    ) {
        self.init(game: game, minimumHeight: minimumHeight, score: score, appColorScheme: appColorScheme,
                  identity: identity, issue: issue, status: status, streak: streak,
                  completionDetails: { EmptyView() })
    }
}
