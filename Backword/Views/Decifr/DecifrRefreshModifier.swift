import SwiftUI

struct DecifrRefreshModifier: ViewModifier {
    @EnvironmentObject private var accountService: AccountService
    @EnvironmentObject private var service: DecifrService
    @EnvironmentObject private var ratingService: OverallRatingService
    @Environment(\.scenePhase) private var phase
    @State private var clockRevision = 0
    let model: DecifrDayViewModel
    let isPlaying: Bool
    var archivePuzzle: DecifrDailyPuzzle? = nil

    private struct Scope: Equatable {
        let account: UUID?
        let phase: ScenePhase
        let clockRevision: Int
    }

    func body(content: Content) -> some View {
        content
            .task(id: Scope(account: accountService.userID, phase: phase, clockRevision: clockRevision)) {
                guard phase == .active else { return }
                await model.refreshWhileActive(
                    account: accountService.userID, service: service, isPlaying: isPlaying, archivePuzzle: archivePuzzle
                ) {
                    ratingService.refreshDecifr()
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in
                clockRevision += 1
            }
    }
}
