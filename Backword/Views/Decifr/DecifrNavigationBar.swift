import SwiftUI

struct DecifrNavigationBar: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var sizeClass
    var showStats: (() -> Void)? = nil
    var isStatsDisabled = false
    var showRules: (() -> Void)? = nil
    @Binding var showsInfoTip: Bool

    init(showStats: (() -> Void)? = nil, isStatsDisabled: Bool = false,
         showRules: (() -> Void)? = nil, showsInfoTip: Binding<Bool> = .constant(false)) {
        self.showStats = showStats
        self.isStatsDisabled = isStatsDisabled
        self.showRules = showRules
        self._showsInfoTip = showsInfoTip
    }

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
                    .popover(isPresented: $showsInfoTip, arrowEdge: .top) {
                        Text("Tap here anytime for the rules and scoring.")
                            .font(AppFont.body())
                            .padding()
                            .presentationCompactAdaptation(.popover)
                    }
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
