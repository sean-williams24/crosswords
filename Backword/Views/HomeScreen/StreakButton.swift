import SwiftUI

enum StreakButtonBackgroundStyle: Equatable {
    case surface
    case inProgress
    case tinted
}

struct StreakButton: View {
    static let popupColorScheme: ColorScheme = .dark

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @State private var showPopup = false

    let streak: Int
    var backgroundStyle: StreakButtonBackgroundStyle = .surface
    var borderStyle: HomeCardBadgeBorderStyle = .none
    var textColor: Color = .appTextPrimary
    var flameColor: Color = .orange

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
                        .font(.caption)
                    Text("\(streak)")
                        .font(AppFont.clueLabel(12))
                        .foregroundColor(textColor)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(backgroundColor)
                .cornerRadius(AppLayout.cardCornerRadius)
                .overlay(border)
            }
            .buttonStyle(.plain)
            .overlay(alignment: .topTrailing) {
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

    private var backgroundColor: Color {
        switch backgroundStyle {
        case .surface:
            return .appSurface.opacity(0.5)
        case .inProgress:
            return PuzzleStatus.inProgress.backgroundColor
        case .tinted:
            return textColor.opacity(0.12)
        }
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
