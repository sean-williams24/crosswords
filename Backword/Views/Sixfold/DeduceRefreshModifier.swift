import SwiftUI

struct DeduceRefreshModifier: ViewModifier {
    @EnvironmentObject private var accountService: AccountService
    @EnvironmentObject private var service: DeduceService
    @EnvironmentObject private var ratingService: OverallRatingService
    @Environment(\.scenePhase) private var phase
    @State private var clockRevision = 0
    let model: DeduceDayViewModel
    let isPlaying: Bool

    private struct Scope: Equatable {
        let account: UUID?
        let phase: ScenePhase
        let clockRevision: Int
    }

    func body(content: Content) -> some View {
        content
            .task(id: Scope(account: accountService.userID, phase: phase, clockRevision: clockRevision)) {
                guard phase == .active else { return }
                await model.refreshWhileActive(account: accountService.userID, service: service, isPlaying: isPlaying) {
                    ratingService.refreshDeduce()
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in
                clockRevision += 1
            }
    }
}
