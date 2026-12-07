import SwiftUI

struct DailyCompletionChevron: View {
    var body: some View {
        Image(systemName: "chevron.forward")
            .font(AppFont.dailyCompletionChevron)
            .dynamicTypeSize(.large)
            .modifier(DailyCompletionWhiteForeground())
            .frame(width: AppLayout.dailyCompletionChevronLaneWidth, alignment: .trailing)
            .accessibilityHidden(true)
    }
}

struct DailyCompletionWhiteForeground: ViewModifier {
    func body(content: Content) -> some View {
        content
            .foregroundStyle(Color.appOnAccent)
            .shadow(color: .dailyCompletionForegroundShadow, radius: AppLayout.dailyCompletionForegroundShadowRadius)
    }
}
