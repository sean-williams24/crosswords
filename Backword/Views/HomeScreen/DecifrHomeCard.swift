import SwiftUI

struct DecifrHomeCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    let status: String
    let streak: Int

    var body: some View {
        HomeGameCardContent(minimumHeight: AppLayout(sizeClass: sizeClass).cardHeight) {
            Text("Decifr").font(AppFont.header()).allowsHitTesting(false).accessibilityHidden(true)
        } details: {
            Text(status).font(AppFont.caption()).allowsHitTesting(false).accessibilityHidden(true)
        } header: {
            HomeGameCardHeader(spacing: AnagramHomeCardLayout.statsSpacing) {
                EmptyView()
            } streak: {
                StreakButton(streak: streak, backgroundStyle: .tinted,
                             textColor: .decifrOnRightPlace, flameColor: .decifrOnRightPlace)
            }
        }
        .foregroundStyle(Color.decifrOnRightPlace)
        .background {
            NavigationLink(value: "decifr") {
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius).fill(Color.decifrRightPlace)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Decifr, \(status)")
        }
    }
}
