import SwiftUI

struct DeduceHomeCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    let status: String
    let streak: Int

    var body: some View {
        HomeGameCardContent(minimumHeight: AppLayout(sizeClass: sizeClass).cardHeight) {
            Text("Deduce").font(AppFont.header()).allowsHitTesting(false).accessibilityHidden(true)
        } details: {
            Text(status).font(AppFont.caption()).allowsHitTesting(false).accessibilityHidden(true)
        } header: {
            HomeGameCardHeader(spacing: AnagramHomeCardLayout.statsSpacing) {
                EmptyView()
            } streak: {
                StreakButton(streak: streak, backgroundStyle: .tinted,
                             textColor: .sixfoldOnRightPlace, flameColor: .sixfoldOnRightPlace)
            }
        }
        .foregroundStyle(Color.sixfoldOnRightPlace)
        .background {
            NavigationLink(value: "deduce") {
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius).fill(Color.sixfoldRightPlace)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Deduce, \(status)")
        }
    }
}
