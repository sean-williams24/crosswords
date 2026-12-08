import SwiftUI

struct DecifrDailyView: View {
    @EnvironmentObject private var accountService: AccountService
    @StateObject private var model = DecifrDayViewModel()
    var completionNavigation: ((String) -> DailyCompletionNavigation)? = nil

    var body: some View {
        Group {
            if model.account == accountService.userID, let game = model.game, let puzzle = model.puzzle {
                DecifrView(viewModel: game, daily: model)
                    .environment(\.dailyCompletionNavigation, completionNavigation?(puzzle.date))
                    .id(gameID)
            } else {
                status
                    .font(AppFont.body())
                    .foregroundStyle(Color.appTextPrimary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color.appBackground.ignoresSafeArea())
                    .navigationTitle("Decifr")
                    .navigationBarTitleDisplayMode(.inline)
            }
        }
        .modifier(DecifrRefreshModifier(model: model, isPlaying: true))
    }

    @ViewBuilder
    private var status: some View {
        if model.account != accountService.userID || model.availability == .loading {
            ProgressView("Loading today’s puzzle…")
        } else if model.availability == .offline {
            Text("Today’s puzzle couldn’t load.")
        } else {
            Text("Today’s puzzle is unavailable.")
        }
    }

    private var gameID: String {
        "\(accountService.userID?.uuidString ?? "guest"):\(model.puzzle?.date ?? "")"
    }
}
