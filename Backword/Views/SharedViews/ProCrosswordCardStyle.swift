import SwiftUI

struct ProCrosswordCardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content
            .background(Color.appSurface.overlay(AppGradient.pro.opacity(0.02)))
            .cornerRadius(AppLayout.cardCornerRadius)
            .overlay {
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                    .stroke(AppGradient.pro, lineWidth: AppLayout.proCrosswordCardBorderWidth)
            }
            .environment(\.colorScheme, WeeklyCrosswordCardAppearance.colorScheme)
    }
}
