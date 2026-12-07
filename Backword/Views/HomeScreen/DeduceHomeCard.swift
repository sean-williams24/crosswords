import SwiftUI

struct DeduceHomeCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    let status: String

    var body: some View {
        NavigationLink(value: "deduce") {
            HomeGameCardContent(minimumHeight: AppLayout(sizeClass: sizeClass).cardHeight) {
                Text("Deduce").font(AppFont.header())
            } details: {
                Text(status).font(AppFont.caption())
            }
            .foregroundStyle(Color.sixfoldOnRightPlace)
            .background(Color.sixfoldRightPlace, in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
        .buttonStyle(.plain)
    }
}
