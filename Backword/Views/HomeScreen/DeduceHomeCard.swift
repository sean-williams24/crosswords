import SwiftUI

struct DeduceHomeCard: View {
    @EnvironmentObject private var accountService: AccountService
    @Environment(\.horizontalSizeClass) private var sizeClass
    @StateObject private var model = DeduceDayViewModel()

    var body: some View {
        Group {
            if model.account == accountService.userID, model.puzzle != nil {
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
        .modifier(DeduceRefreshModifier(model: model, isPlaying: false))
    }

    private var status: String {
        if model.game?.outcome == .won { return "Solved" }
        if model.game?.outcome == .lost { return "Unsolved" }
        return model.progress == nil ? "New" : "In Progress"
    }
}
