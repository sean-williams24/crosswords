import SwiftUI

struct DecifrDailyView: View {
    @EnvironmentObject private var accountService: AccountService
    @StateObject private var model = DecifrDayViewModel()
    var archivePuzzle: DecifrDailyPuzzle? = nil
    var completionNavigation: ((String) -> DailyCompletionNavigation)? = nil

    var body: some View {
        Group {
            if model.account == accountService.userID, let game = model.game, let puzzle = model.puzzle {
                DecifrView(viewModel: game, daily: model)
                    .environment(\.dailyCompletionNavigation, completionNavigation?(puzzle.date))
                    .id(gameID)
            } else {
                statusScreen
            }
        }
        .modifier(DecifrRefreshModifier(model: model, isPlaying: true, archivePuzzle: archivePuzzle))
    }

    private var statusScreen: some View {
        GameDynamicTypeContainer {
            VStack(spacing: 0) {
                DecifrNavigationBar()
                Text("Decifr")
                    .font(AppFont.header())
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, AppLayout.screenPadding)
                status
                    .font(AppFont.body())
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .foregroundStyle(Color.appTextPrimary)
        }
        .background(Color.appBackground.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .navigationBarBackButtonHidden()
        .enableSwipeBack()
    }

    @ViewBuilder
    private var status: some View {
        if model.account != accountService.userID || model.availability == .loading {
            ProgressView(archivePuzzle == nil ? "Loading today’s puzzle…" : "Loading puzzle…")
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
