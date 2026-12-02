import SwiftUI

struct GameProgressRefreshModifier: ViewModifier {
    @EnvironmentObject private var accountService: AccountService
    @EnvironmentObject private var ratingService: OverallRatingService

    let game: CloudGameType
    let contentKey: String
    let canRestore: @MainActor () -> Bool
    let restore: @MainActor () -> Bool

    func body(content: Content) -> some View {
        let accountID = accountService.userID
        content
            .task(id: accountID) {
                guard let accountID else { return }
                await accountService.refreshGameProgress(
                    game, contentKey: contentKey, accountID: accountID, canRestore: canRestore,
                    restore: restoreAndRefreshRating
                )
            }
            .onChange(of: accountService.syncRevision) { _, _ in
                guard let accountID, accountService.userID == accountID, canRestore() else { return }
                _ = restoreAndRefreshRating()
            }
    }

    @MainActor
    private func restoreAndRefreshRating() -> Bool {
        guard restore() else { return false }
        ratingService.refresh()
        return true
    }
}
