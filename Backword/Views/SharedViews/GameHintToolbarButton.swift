import SwiftUI

struct GameHintToolbarButton: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var sizeClass

    let title: LocalizedStringKey
    var isRevealed = false
    let action: () -> Void

    var body: some View {
        let layout = AppLayout(sizeClass: sizeClass)
        Button(action: action) {
            HStack(spacing: AppLayout.gameToolbarHintSpacing) {
                Text(title)
                    .font(AppFont.body(layout.iconTextSize))
                Image(systemName: isRevealed ? "lightbulb.fill" : "lightbulb")
                    .font(AppFont.body(layout.iconGlyphSize))
                    .frame(width: layout.iconSize, height: layout.iconSize)
                    .symbolEffect(.pulse, options: .repeating, isActive: !reduceMotion)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(isRevealed ? Color.appCorrect : .solvedGold)
        }
    }
}
