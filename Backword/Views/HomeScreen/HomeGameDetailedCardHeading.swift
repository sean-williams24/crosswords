import SwiftUI

struct HomeGameDetailedCardHeading<Title: View, Issue: View, Streak: View>: View {
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.homeGameDetailedHeadingHeight) private var sharedHeight
    let usesLogo: Bool
    @ViewBuilder var title: () -> Title
    @ViewBuilder var issue: () -> Issue
    @ViewBuilder var streak: () -> Streak

    var body: some View {
        content(minimumHeight: sharedHeight)
            .background {
                // Measure the natural heading separately so shared heights can shrink too.
                content(minimumHeight: 0)
                    .fixedSize(horizontal: false, vertical: true)
                    .hidden()
                    .background {
                        GeometryReader { geometry in
                            Color.clear.preference(key: HomeGameDetailedHeadingHeightPreference.self,
                                                   value: geometry.size.height)
                        }
                    }
                    .accessibilityHidden(true)
                    .allowsHitTesting(false)
            }
    }

    private func content(minimumHeight: CGFloat) -> some View {
        HomeGameDetailedHeadingLayout(
            horizontalSpacing: AppLayout.homeGamePreviewSpacing,
            titleIssueSpacing: AppLayout.homeGameTitleIssueSpacing,
            titleStreakSpacing: AppLayout.homeGameDetailedTitleStreakSpacing,
            minimumHeight: minimumHeight,
            layoutDirection: layoutDirection
        ) {
            VStack(spacing: 0) {
                if usesLogo {
                    title()
                } else {
                    HomeGameHeadingTextLayout(edge: .title) { title() }
                }
            }
            VStack(spacing: 0) { issue() }
            VStack(spacing: 0) { streak() }
        }
    }
}

struct HomeGameDetailedHeadingHeightPreference: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

private struct HomeGameDetailedHeadingHeightKey: EnvironmentKey {
    static let defaultValue: CGFloat = 0
}

extension EnvironmentValues {
    var homeGameDetailedHeadingHeight: CGFloat {
        get { self[HomeGameDetailedHeadingHeightKey.self] }
        set { self[HomeGameDetailedHeadingHeightKey.self] = newValue }
    }
}
