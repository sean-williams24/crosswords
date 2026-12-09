import SwiftUI

struct DecifrNavigationBar: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var sizeClass
    var showStats: (() -> Void)? = nil
    var isStatsDisabled = false
    var showRules: (() -> Void)? = nil

    private var appLayout: AppLayout { AppLayout(sizeClass: sizeClass) }

    var body: some View {
        HStack(spacing: AppLayout.gameToolbarActionSpacing) {
            iconButton("chevron.left", label: "Back") { dismiss() }
            Spacer()
            if let showStats {
                iconButton("brain.head.profile", label: "Decifr stats", action: showStats)
                    .disabled(isStatsDisabled)
            }
            if let showRules {
                iconButton("info.circle", label: "How to Play", action: showRules)
            }
        }
        .font(AppFont.body(appLayout.iconGlyphSize))
        .foregroundStyle(Color.appTextPrimary)
        .padding(.horizontal, AppLayout.screenPadding)
    }

    private func iconButton(_ symbol: String, label: LocalizedStringKey, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .frame(width: appLayout.iconSize, height: max(appLayout.iconSize, AppLayout.minimumTouchTarget))
                .contentShape(Rectangle())
        }
        .accessibilityLabel(label)
    }
}
