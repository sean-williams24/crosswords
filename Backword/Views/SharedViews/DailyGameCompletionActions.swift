import SwiftUI

struct DailyGameCompletionActions: View {
    @Environment(\.dailyCompletionNavigation) private var navigation

    var body: some View {
        if let navigation {
            let actions = navigation.actions()
            if !actions.isEmpty {
                VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
                    ForEach(actions, id: \.self) { action in
                        button(for: action) { navigation.open(action) }
                    }
                }
                .padding(.horizontal, AppLayout.screenPadding)
            }
        }
    }

    @ViewBuilder
    private func button(for action: DailyCompletionAction, open: @escaping () -> Void) -> some View {
        switch action {
        case .play(let game):
            Button(action: open) {
                DailyGameCompletionPlayLabel(gameName: game.displayName) {
                    HomeDailyChallengeCelebrationLogo(game: game, style: .completion)
                }
                .background(DailyHomeCardBackground(game: game))
                .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
            }
            .buttonStyle(.plain)
        case .archive:
            AdFreeExperienceButton(content: .completionArchive, action: open)
        case .proCrossword:
            Button(action: open) {
                DailyGameCompletionPlayLabel(gameName: "Pro Crossword") {
                    ProCrosswordCardIdentity(showsDimensions: false)
                }
                .modifier(ProCrosswordCardStyle())
            }
            .buttonStyle(.plain)
        }
    }
}
