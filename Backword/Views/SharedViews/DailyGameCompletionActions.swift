import SwiftUI

struct DailyGameCompletionActions: View {
    @Environment(\.dailyCompletionNavigation) private var navigation

    var body: some View {
        if let navigation {
            let actions = navigation.actions()
            if !actions.isEmpty {
                VStack(spacing: AppLayout.homeDailyCelebrationRowSpacing) {
                    ForEach(actions, id: \.self) { action in
                        Button {
                            navigation.open(action)
                        } label: {
                            label(for: action)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, AppLayout.screenPadding)
            }
        }
    }

    @ViewBuilder
    private func label(for action: DailyCompletionAction) -> some View {
        switch action {
        case .play(let game):
            let logo = HomeDailyChallengeCelebrationLogo(game: game, style: .completion)
            VStack(spacing: AppLayout.homeDailyCelebrationRowSpacing) {
                ViewThatFits(in: .horizontal) {
                    logo
                    logo.dynamicTypeSize(...AppLayout.gameMaximumDynamicTypeSize)
                }
                .accessibilityHidden(true)
                Text("Play now")
                    .font(AppFont.caption())
                    .foregroundStyle(Color.appOnAccent)
                    .multilineTextAlignment(.center)
            }
            .modifier(DailyCompletionButtonStyle(color: game.homeProgressColor, surface: .appBackground))
            .environment(\.colorScheme, .dark)
            .accessibilityLabel(Text("Play \(game.displayName)"))
        case .archive:
            Label("Archive", systemImage: "archivebox")
                .font(AppFont.body())
                .modifier(DailyCompletionButtonStyle(color: .appAccent))
        case .proCrossword:
            Label("Pro Crossword", systemImage: "square.grid.3x3")
                .font(AppFont.body())
                .modifier(DailyCompletionButtonStyle(color: .solvedGold))
        }
    }
}

private struct DailyCompletionButtonStyle: ViewModifier {
    let color: Color
    var surface: Color? = nil

    func body(content: Content) -> some View {
        content
            .foregroundStyle(color)
            .padding(.horizontal, AppLayout.profileDailyRowHorizontalPadding)
            .padding(.vertical, AppLayout.homeDailyCelebrationRowSpacing)
            .frame(maxWidth: .infinity, minHeight: AppLayout.minimumTouchTarget)
            .background {
                ZStack {
                    surface
                    color.opacity(0.1)
                }
                .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
            }
            .contentShape(Rectangle())
    }
}
