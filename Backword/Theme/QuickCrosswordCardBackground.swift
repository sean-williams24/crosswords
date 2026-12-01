import SwiftUI

struct QuickCrosswordCardBackground: View {
    var cornerRadius = AppLayout.cardCornerRadius
    var colorScheme: ColorScheme = .light

    var body: some View {
        Canvas { context, size in
            guard size.width > 0, size.height > 0 else { return }
            if colorScheme == .dark {
                // Use the same diagonal across card sizes by drawing in unit coordinates.
                context.scaleBy(x: size.width, y: size.height)
                context.fill(Path(CGRect(x: 0, y: 0, width: 1, height: 1)), with: .linearGradient(
                    AppGradient.quickCardDark, startPoint: CGPoint(x: 0, y: 1), endPoint: CGPoint(x: 1, y: 0)
                ))
                return
            }

            let bounds = CGRect(origin: .zero, size: size)

            // CSS measures 155 degrees clockwise from the top. Project the card
            // onto that axis so the angle holds as the card changes shape.
            let angle = CGFloat.pi * 155 / 180
            let dx = sin(angle), dy = -cos(angle)
            let halfLength = (size.width * dx + size.height * dy) / 2
            let start = CGPoint(x: bounds.midX - dx * halfLength, y: bounds.midY - dy * halfLength)
            let end = CGPoint(x: bounds.midX + dx * halfLength, y: bounds.midY + dy * halfLength)
            context.fill(Path(bounds), with: .linearGradient(AppGradient.quickCardBase, startPoint: start, endPoint: end))

            // In these coordinates a unit circle covers 76% of the width and
            // 100% of the height in each radial direction.
            context.scaleBy(x: size.width * 0.76, y: size.height)
            context.fill(Path(CGRect(x: 0, y: 0, width: 1 / 0.76, height: 1)), with: .radialGradient(
                AppGradient.quickCardGlow, center: CGPoint(x: 1.10 / 0.76, y: 0.26),
                startRadius: 0, endRadius: 1
            ))
        }
        .clipShape(RoundedRectangle(cornerRadius: cornerRadius))
    }
}
