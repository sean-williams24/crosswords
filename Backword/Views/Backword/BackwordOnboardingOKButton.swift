import SwiftUI

struct BackwordOnboardingOKButton: View {
    let isTopCard: Bool
    let action: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isExpanded = false

    var body: some View {
        let pulseAnimation = Self.pulseAnimation(isTopCard: isTopCard, reduceMotion: reduceMotion)
        let canPulse = pulseAnimation != nil

        Button(action: action) {
            Text("OK")
                .font(AppFont.clueLabel())
                .foregroundStyle(Color.appOnAccent)
                .frame(
                    width: AppLayout.backwordOnboardingOKButtonSize,
                    height: AppLayout.backwordOnboardingOKButtonSize
                )
                .background(Color.appAccent)
                .clipShape(Circle())
        }
        .buttonStyle(Style(
            isExpanded: canPulse && isExpanded,
            pulseAnimation: pulseAnimation,
            reduceMotion: reduceMotion
        ))
        .accessibilityLabel("Dismiss instruction")
        .accessibilityHint("Dismisses this Backword instruction")
        .task(id: canPulse) {
            isExpanded = canPulse
        }
    }

    static func pulseAnimation(isTopCard: Bool, reduceMotion: Bool) -> Animation? {
        guard isTopCard, !reduceMotion else { return nil }
        return .easeInOut(duration: 0.85).repeatForever(autoreverses: true)
    }

    private struct Style: ButtonStyle {
        let isExpanded: Bool
        let pulseAnimation: Animation?
        let reduceMotion: Bool

        func makeBody(configuration: Configuration) -> some View {
            configuration.label
                .scaleEffect(isExpanded ? 1.07 : 1)
                .shadow(
                    color: Color.appAccent.opacity(isExpanded ? 0.38 : 0.18),
                    radius: isExpanded ? 6 : 2
                )
                .animation(pulseAnimation, value: isExpanded)
                .scaleEffect(configuration.isPressed ? 0.88 : 1)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: configuration.isPressed)
        }
    }
}
