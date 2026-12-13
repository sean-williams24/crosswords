import SwiftUI

struct ProOnlyBadge: View {
    @Environment(\.colorScheme) private var colorScheme
    @ScaledMetric private var iconSize: CGFloat = 10
    @ScaledMetric private var iconOffset: CGFloat = 1

    var foregroundColor: Color? = nil

    var textColor: Color { foregroundColor ?? .homeCardBadgeForeground(for: colorScheme) }

    private var backgroundTint: Color {
        .homeCardProOnlyForeground(for: colorScheme)
    }

    var body: some View {
        HStack(spacing: 6) {
            Text("Unlock")
                .font(AppFont.clueLabel(10))
                .tracking(0.8)
            Image(systemName: "lock.fill")
                .font(.system(size: iconSize))
                .offset(y: iconOffset)
        }
        .foregroundColor(textColor)
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(backgroundTint.opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        .accessibilityElement(children: .combine)
    }
}
