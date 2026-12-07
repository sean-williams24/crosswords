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
            DailyGameCompletionPlayLabel(game: game)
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

    func body(content: Content) -> some View {
        content
            .foregroundStyle(color)
            .padding(.horizontal, AppLayout.profileDailyRowHorizontalPadding)
            .padding(.vertical, AppLayout.homeDailyCelebrationRowSpacing)
            .frame(maxWidth: .infinity, minHeight: AppLayout.minimumTouchTarget)
            .background(color.opacity(0.1), in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
            .contentShape(Rectangle())
    }
}
