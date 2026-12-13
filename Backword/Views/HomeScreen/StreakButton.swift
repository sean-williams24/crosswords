import SwiftUI

struct StreakButton: View {
    static let popupColorScheme: ColorScheme = .dark
    static let popupAlignment: Alignment = .topLeading

    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @ScaledMetric(relativeTo: .caption) private var iconHeight = AppLayout.homeCardBadgeFontSize
    @State private var showPopup = false

    let streak: Int
    var borderStyle: HomeCardBadgeBorderStyle = .none
    var backgroundTint: Color = .appTextPrimary

    var foregroundColor: Color? = nil

    var textColor: Color { foregroundColor ?? .homeCardBadgeForeground(for: colorScheme) }

    var flameColor: Color { textColor }

    var body: some View {
        if streak > 0 {
            Button {
                showPopup.toggle()
                if showPopup {
                    Task {
                        try? await Task.sleep(nanoseconds: 4_000_000_000)
                        withAnimation(.easeInOut(duration: 0.2)) {
                            showPopup = false
                        }
                    }
                }
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: "flame.fill")
                        .foregroundColor(flameColor)
                        .font(.caption2)
                        .frame(height: iconHeight)
                    Text("\(streak)")
                        .font(AppFont.clueLabel(AppLayout.homeCardBadgeFontSize))
                        .foregroundColor(textColor)
                }
                .padding(.horizontal, AppLayout.homeCardBadgeHorizontalPadding)
                .padding(.vertical, AppLayout.homeCardBadgeVerticalPadding)
                .background(badgeBackground)
                .cornerRadius(AppLayout.cardCornerRadius)
                .overlay(border)
            }
            .buttonStyle(.plain)
            .overlay(alignment: Self.popupAlignment) {
                if showPopup {
                    Text("\(streak)-day streak")
                        .fixedSize()
                        .font(AppFont.clueLabel(12))
                        .foregroundColor(.appTextPrimary)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(Color.appSurface)
                        .cornerRadius(10)
                        .shadow(color: .black.opacity(0.15), radius: 8, y: 2)
                        .offset(y: dynamicTypeSize >= .accessibility1 ? -60 : 0)
                        .environment(\.colorScheme, Self.popupColorScheme)
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                        .transition(.opacity.combined(with: .move(edge: .bottom)))
                }
            }
            .animation(.easeInOut(duration: 0.2), value: showPopup)
            .accessibilityLabel("\(streak)-day streak")
        }
    }

    var badgeBackground: Color {
        backgroundTint.opacity(0.12)
    }

    @ViewBuilder
    private var border: some View {
        switch borderStyle {
        case .none:
            EmptyView()
        case .white:
            RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                .strokeBorder(Color.appSurface, lineWidth: 1)
                .environment(\.colorScheme, .light)
        }
    }
}
