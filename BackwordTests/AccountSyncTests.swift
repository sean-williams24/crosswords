import Foundation
import AuthenticationServices
import Supabase
import Testing
@testable import Backword

@Suite("Account Sync Tests")
struct AccountSyncTests {
    @Test("Backword restores saved guesses without replacing a draft")
    @MainActor
    func backwordRestoresProgressWithoutReplacingDraft() {
        let word = BackwordWord(id: "backword", date: "2026-12-02", word: "CASTLE", clue: "Fortress")
        var saved = BackwordProgress(date: word.date)
        let model = BackwordViewModel(word: word, progress: saved)
        saved.guesses = ["PLANET"]

        model.onInputChange("G")
        #expect(!model.restoreCloudProgress(saved))
        #expect(model.currentInput == "G")
        #expect(model.progress.guesses.isEmpty)

        model.onInputChange("")
        #expect(model.restoreCloudProgress(saved))
        #expect(model.progress.guesses == ["PLANET"])
        #expect(!model.restoreCloudProgress(saved))
    }

    @Test("Midword restores a timed attempt and keeps a draft on the board")
    @MainActor
    func midwordRestoresProgressWithoutReplacingDraft() {
        let puzzle = MidwordPuzzle(
            id: "midword", date: "2026-12-02", puzzleNumber: 1,
            firstWord: "KEY", secondWord: "BOOK", answer: "NOTE", alternatives: []
        )
        var saved = MidwordProgress(date: puzzle.date)
        let model = MidwordViewModel(puzzle: puzzle, progress: saved, logEvent: { _ in })
        saved.start(at: Date().addingTimeInterval(-30))

        #expect(model.restoreCloudProgress(saved))
        #expect(model.hasStarted)
        #expect(model.progress.startedAt == saved.startedAt)

        model.enterLetter("B")
        saved.giveUp()
        #expect(!model.restoreCloudProgress(saved))
        #expect(model.input == "B")
        #expect(!model.isComplete)
    }

    @Test("Daily and weekly crosswords restore until the player edits the grid",
          arguments: [Puzzle.sample, Puzzle.sample13x13])
    @MainActor
    func crosswordRestoresUntilEdited(sample: Puzzle) {
        let puzzle = Puzzle(
            id: UUID().uuidString, puzzleNumber: sample.puzzleNumber, date: sample.date,
            size: sample.size, cells: sample.cells, clues: sample.clues
        )
        let model = GameViewModel(puzzle: puzzle, persistProgress: { _ in })
        var saved = model.progress
        let row = model.selectedRow
        let col = model.selectedCol
        saved.entries[row][col] = "A"

        #expect(model.restoreCloudProgress(saved))
        #expect(model.enteredLetter(row: row, col: col) == "A")
        model.enterLetter("B")
        saved.completedAt = Date()

        #expect(!model.restoreCloudProgress(saved))
        #expect(model.enteredLetter(row: row, col: col) == "B")
        #expect(!model.progress.isComplete)
    }

    @Test("Anagram restores the saved arrangement and keeps moves made on this device")
    @MainActor
    func anagramRestoresUntilEdited() {
        let puzzle = AnagramPuzzle(
            id: UUID().uuidString, date: UUID().uuidString, puzzleNumber: 1, schemaVersion: 1,
            answer: "TRIANGLE", acceptedAnswers: ["INTEGRAL"], initialScramble: "RAGTLINE"
        )
        let model = AnagramViewModel(puzzle: puzzle, persistsChanges: false)
        var saved = AnagramProgress(puzzle: puzzle)
        saved.place(0, in: puzzle)

        #expect(model.restoreCloudProgress(saved))
        #expect(model.progress?.placementHistory == [0])
        model.place(1)
        saved.giveUp()

        #expect(!model.restoreCloudProgress(saved))
        #expect(model.progress?.placementHistory == [0, 1])
        #expect(model.progress?.isComplete == false)
    }

    @Test("Signed-in progress paths are isolated from the guest path")
    func progressNamespacesAreIsolated() {
        let base = URL(fileURLWithPath: "/tmp/backword-progress")

        #expect(ProgressStorageNamespace.directory(base: base, accountID: nil) == base)

        #expect(ProgressStorageNamespace.directory(base: base, accountID: "account-a").path == "/tmp/backword-progress/users/account-a")

        #expect(ProgressStorageNamespace.directory(base: base, accountID: "account-b").path == "/tmp/backword-progress/users/account-b")
    }

    @Test("The cloud snapshot skips only Backword saves already in the cloud")
    func skipsUnchangedCloudProgress() {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions.insert(.withFractionalSeconds)
        var saved = BackwordProgress(date: "2026-08-06")
        saved.guesses = ["PLANET"]
        let payload = CloudBackwordPayload(saved, formatter: formatter)
        let snapshot = CloudProgressSnapshot([payload], formatter: formatter)

        #expect(snapshot.contains(payload))
        #expect(!snapshot.contains(CloudBackwordPayload(BackwordProgress(date: "2026-08-07"), formatter: formatter)))

        var restored = saved
        restored.updatedAt = saved.updatedAt.addingTimeInterval(60)
        #expect(snapshot.contains(CloudBackwordPayload(restored, formatter: formatter)))

        // Identical timestamps do not prove two devices have the same record.
        saved.guesses.append("GARDEN")
        #expect(!snapshot.contains(CloudBackwordPayload(saved, formatter: formatter)))
    }

    @Test("Equivalent crossword sets skip uploading but changes to the score still sync")
    func comparesCrosswordProgressWithoutArrayOrder() throws {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions.insert(.withFractionalSeconds)
        var saved = UserProgress(puzzleId: "daily-1", size: 9, puzzleDate: "2026-08-06")
        saved.completedClueIds = [1, 2]
        saved.hintedClueIds = [1, 2]
        saved.gaveUpRevealedCells = ["0,0", "0,1"]
        let payload = CloudCrosswordPayload(saved, formatter: formatter)
        var json = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)) as? [String: Any])
        json["completedClueIds"] = [2, 1]
        json["hintedClueIds"] = [2, 1]
        json["gaveUpRevealedCells"] = ["0,1", "0,0"]
        let cloud = try JSONDecoder().decode(CloudCrosswordPayload.self, from: JSONSerialization.data(withJSONObject: json))
        let snapshot = CloudProgressSnapshot([cloud], formatter: formatter)

        #expect(snapshot.contains(payload))
        saved.releaseDateScore = 3
        #expect(!snapshot.contains(CloudCrosswordPayload(saved, formatter: formatter)))
    }

    @Test("Interrupted guest migration remains owned by the first account")
    func guestMigrationCannotBeClaimedByAnotherAccount() {
        defer { ProgressStorageNamespace.clearGuestMigrationClaim() }
        ProgressStorageNamespace.clearGuestMigrationClaim()

        #expect(ProgressStorageNamespace.claimGuestMigration(for: "account-a"))
        #expect(!ProgressStorageNamespace.claimGuestMigration(for: "account-b"))
        #expect(ProgressStorageNamespace.claimGuestMigration(for: "account-a"))

        ProgressStorageNamespace.clearGuestMigrationClaim()
        #expect(ProgressStorageNamespace.claimGuestMigration(for: "account-b"))
    }

    @Test("A solved Backword record wins over in-progress local guesses")
    func solvedBackwordWinsMerge() {
        var local = BackwordProgress(date: "2026-08-06")
        local.guesses = ["PLANET", "GARDEN"]

        var remote = BackwordProgress(date: "2026-08-06")
        remote.guesses = ["PLANET"]
        remote.wonFlag = true
        remote.completedAt = Date(timeIntervalSince1970: 1_800_000_000)

        #expect(CloudProgressRanking.shouldReplace(
            local: local,
            with: remote,
            formatter: ISO8601DateFormatter()
        ))
    }

    @Test("Further crossword progress wins when neither record is terminal")
    func furthestCrosswordProgressWinsMerge() {
        var local = UserProgress(puzzleId: "daily-1", size: 9, puzzleDate: "2026-08-06", totalClues: 12)
        local.completedClueIds = [1]

        var remote = UserProgress(puzzleId: "daily-1", size: 9, puzzleDate: "2026-08-06", totalClues: 12)
        remote.completedClueIds = [1, 2]

        #expect(CloudProgressRanking.shouldReplace(
            local: local,
            with: remote,
            formatter: ISO8601DateFormatter()
        ))
    }

    @Test("An entitlement function's safe response body is shown to the account holder")
    func entitlementFunctionFailureUsesResponseBody() {
        let error = FunctionsError.httpError(
            code: 400,
            data: Data("Apple Server API credentials are invalid".utf8)
        )

        #expect(AccountFunctionError.message(for: error) == "Apple Server API credentials are invalid")
    }

    @Test("An empty entitlement function response retains its HTTP status")
    func entitlementFunctionFailureWithoutBodyUsesStatus() {
        let error = FunctionsError.httpError(code: 400, data: Data())

        #expect(AccountFunctionError.message(for: error) == "Subscription linking failed (server returned 400).")
    }

    @Test("Account function requests use the signed-in session token")
    func accountFunctionRequestUsesAccessToken() {
        #expect(AccountFunctionRequest.authenticatedHeaders(accessToken: "session-token") == [
            "Authorization": "Bearer session-token"
        ])
    }

    @Test("A StoreKit reconciliation is uniquely identified by its transaction")
    func storeKitReconciliationUsesTransactionID() {
        let reconciliation = AppleEntitlementReconciliation(
            transactionID: "transaction-123",
            originalTransactionID: "original-123",
            signedTransactionInfo: "signed-transaction"
        )

        #expect(reconciliation.id == "transaction-123")
    }

    @Test("Task cancellation is not shown as an account error")
    func cancellationIsNotPresentedAsAccountError() {
        #expect(!AccountErrorPresentation.shouldPresent(CancellationError()))
        #expect(!AccountErrorPresentation.shouldPresent(
            NSError(domain: "example", code: 1),
            taskIsCancelled: true
        ))
    }

    @Test("Genuine account errors remain visible")
    func genuineAccountErrorIsPresented() {
        #expect(AccountErrorPresentation.shouldPresent(
            NSError(domain: "example", code: 1),
            taskIsCancelled: false
        ))
    }

    @Test("A server-confirmed missing account clears the cached local session")
    func unavailableAccountRequiresLocalSignOut() {
        #expect(AccountSessionValidation.requiresLocalSignOut(for: AuthError.sessionMissing))

        let response = HTTPURLResponse(
            url: URL(string: "https://example.com/auth/v1/user")!,
            statusCode: 404,
            httpVersion: nil,
            headerFields: nil
        )!
        let missingUser = AuthError.api(
            message: "User not found",
            errorCode: .userNotFound,
            underlyingData: Data(),
            underlyingResponse: response
        )

        #expect(AccountSessionValidation.requiresLocalSignOut(for: missingUser))
    }

    @Test("A connection failure never signs out a cached account")
    func connectionFailureDoesNotRequireLocalSignOut() {
        #expect(!AccountSessionValidation.requiresLocalSignOut(for: URLError(.notConnectedToInternet)))
    }

    @Test("The deletion notice explains cloud and local data separately")
    func deletionNoticeExplainsWhatChanged() {
        #expect(AccountDeletionPresentation.message.contains("cloud-synced game progress"))
        #expect(AccountDeletionPresentation.message.contains("Apple subscription"))
        #expect(AccountDeletionPresentation.message.contains("stored locally"))
        #expect(AccountDeletionPresentation.message.contains("signed out"))
    }

    @Test("Sign-in failures use safe provider-specific retry copy")
    func signInFailureUsesSafeRetryCopy() {
        let error = AccountSignInErrorPresentation.error(
            for: GoogleNativeSignInError.missingIDToken,
            provider: .google
        )

        #expect(error == AccountSignInError(
            title: "Couldn't sign in",
            message: "We couldn't complete Google sign-in. Please try again or use the other option."
        ))
    }

    @Test("Offline sign-in failures explain how to recover")
    func offlineSignInFailureUsesConnectionCopy() {
        let error = AccountSignInErrorPresentation.error(
            for: URLError(.notConnectedToInternet),
            provider: .apple
        )

        #expect(error == AccountSignInError(
            title: "Couldn't sign in",
            message: "Check your internet connection and try again."
        ))
    }

    @Test("Cancelled sign-in is not shown as an error")
    func cancelledSignInIsNotPresented() {
        #expect(AccountSignInErrorPresentation.error(
            for: CancellationError(),
            provider: .google
        ) == nil)
    }

    #if DEBUG
    @Test("Debug previews use the same safe sign-in copy as production errors")
    func signInErrorPreviewsUseSafeCopy() {
        #expect(AccountSignInErrorPreview.apple.error == AccountSignInError(
            title: "Couldn't sign in",
            message: "We couldn't complete Apple sign-in. Please try again or use the other option."
        ))
        #expect(AccountSignInErrorPreview.google.error == AccountSignInError(
            title: "Couldn't sign in",
            message: "We couldn't complete Google sign-in. Please try again or use the other option."
        ))
        #expect(AccountSignInErrorPreview.offline.error == AccountSignInError(
            title: "Couldn't sign in",
            message: "Check your internet connection and try again."
        ))
    }
    #endif

    @Test("A confirmed cross-account purchase conflict has clear device-only Pro copy")
    func linkedElsewherePurchasePresentation() {
        #expect(AccountEntitlementPresentation.linkedPurchaseErrorMessage(
            "This purchase belongs to a different Backword account."
        ) == "This purchase belongs to a different Intervls account.")
        #expect(AccountEntitlementPresentation.linkedElsewhereExplanation.contains("not shared"))
        #expect(AccountEntitlementPresentation.linkedPurchaseErrorMessage(
            "Apple transaction lookup failed (500)."
        ) == nil)
    }

    @Test("Account Pro status uses the shared Pro logo and mutes inactive access")
    func accountProStatusPresentation() {
        #expect(RatingAccountProStatusPresentation.logoName == "Pro")
        #expect(RatingAccountProStatusPresentation.logoWidth > 32)
        #expect(RatingAccountProStatusPresentation.logoHeight > 18)
        #expect(RatingAccountProStatusPresentation.inactiveGrayscale == 1)
        #expect(RatingAccountProStatusPresentation.inactiveOpacity < 1)
    }

    @Test("The rating footer surface covers the bottom scroll inset")
    func ratingFooterSurfacePresentation() {
        #expect(RatingDetailSheetLayout.footerSurfaceExtension > 0)
    }

    @Test("Signed-out account actions have clear copy")
    func signedOutAccountActionPresentation() {
        #expect(AccountSheetGuestAccessPresentation.pageTitle == "Sign in or create an account")
        #expect(AccountSheetGuestAccessPresentation.actionTitle == "Play as guest")
    }

    @Test("Account sync presentation distinguishes active and completed sync states")
    func accountSyncPresentation() {
        #expect(AccountSyncPresentation.statusText(isSyncing: true) == "Syncing your games…")
        #expect(AccountSyncPresentation.statusText(isSyncing: false) == "Progress and stats are synced - Tap to sync again")
        #expect(AccountSyncPresentation.spinnerAccessibilityLabel == "Syncing your games")
    }

    @Test("Apple sign-in requests the account details needed for profile setup")
    func appleSignInRequestConfiguration() {
        let request = ASAuthorizationAppleIDProvider().createRequest()

        AppleSignInRequestConfiguration.configure(request)

        #expect(Set(request.requestedScopes ?? []) == Set([.fullName, .email]))
    }

    @Test("A new authenticated session activates account-scoped persistence once")
    func newSessionActivatesPersistence() {
        let transition = AccountSessionTransition(
            activePersistenceAccountID: nil,
            newAccountID: "account-a"
        )

        #expect(transition.requiresPersistenceActivation)
    }

    @Test("Repeated auth events for the same account do not restart guest migration")
    func repeatedSessionDoesNotActivatePersistence() {
        let transition = AccountSessionTransition(
            activePersistenceAccountID: "account-a",
            newAccountID: "account-a"
        )

        #expect(!transition.requiresPersistenceActivation)
    }

    @Test("Settings only offers account deletion to signed-in users")
    func settingsDeleteAccountVisibility() {
        #expect(SettingsAccountActionVisibility.showsDeleteAccount(isSignedIn: true))
        #expect(!SettingsAccountActionVisibility.showsDeleteAccount(isSignedIn: false))
    }

    @Test("Settings deletion confirmation explains the destructive action")
    func settingsDeletionConfirmationPresentation() {
        #expect(SettingsDeletionConfirmationPresentation.title == "Delete Intervls account?")
        #expect(SettingsDeletionConfirmationPresentation.message.contains("cloud progress"))
        #expect(SettingsDeletionConfirmationPresentation.message.contains("does not cancel your Apple subscription"))
    }

    @Test("First account sync captures legacy guest release-day crossword points")
    func capturesLegacyGuestReleaseDayScore() {
        let date = ContentReleaseCalendar().dailyDateString
        var rating = OverallRating()
        rating.upsertDailyCrossword(score: 3, date: date)
        var progress = UserProgress(
            puzzleId: "daily-9",
            size: 9,
            puzzleDate: date,
            totalClues: 21,
            isWeekly: false
        )
        progress.completedClueIds = [1]

        let migrated = AccountProgressMigration.captureGuestReleaseDateScores([progress], rating: rating)

        #expect(migrated.first?.completedClueIds == [1])
        #expect(migrated.first?.releaseDateScore == 3)
    }

    @Test("A migrated release-day score cannot be replaced by later archive progress")
    func retainsReleaseDayScoreDuringArchiveProgress() {
        var progress = UserProgress(
            puzzleId: "daily-9",
            size: 9,
            puzzleDate: "2026-08-09",
            totalClues: 21,
            isWeekly: false
        )
        progress.releaseDateScore = 1
        progress.completedClueIds = Set(1...21) // Later archive completion.

        #expect(progress.releaseDateScore == 1)
    }

    @Test("Existing account progress converts its saved aggregate score only once")
    func capturesExistingAccountLegacyScoreOnlyWhenSnapshotIsEmpty() {
        let date = ContentReleaseCalendar().dailyDateString
        var rating = OverallRating()
        rating.upsertDailyCrossword(score: 2, date: date)
        var progress = UserProgress(
            puzzleId: "daily-12",
            size: 9,
            puzzleDate: date,
            totalClues: 22,
            isWeekly: false
        )

        let captured = AccountProgressMigration.captureGuestReleaseDateScores([progress], rating: rating)
        progress.releaseDateScore = captured[0].releaseDateScore
        rating.upsertDailyCrossword(score: 5, date: date)
        let preserved = AccountProgressMigration.captureGuestReleaseDateScores([progress], rating: rating)

        #expect(preserved[0].releaseDateScore == 2)
    }

    @Test("Legacy weekly points migrate without changing the saved grid")
    func capturesLegacyWeeklyScoreWithoutChangingProgress() {
        let date = ContentReleaseCalendar().weeklyDateString
        var rating = OverallRating()
        rating.upsertWeeklyCrossword(score: 4, date: date)
        var progress = UserProgress(
            puzzleId: "weekly-9",
            size: 13,
            puzzleDate: date,
            totalClues: 35,
            isWeekly: true
        )
        progress.completedClueIds = [4, 8, 15]
        progress.entries[0][0] = "A"

        let migrated = AccountProgressMigration.captureGuestReleaseDateScores([progress], rating: rating)

        #expect(migrated.first?.releaseDateScore == 4)
        #expect(migrated.first?.completedClueIds == [4, 8, 15])
        #expect(migrated.first?.entries[0][0] == "A")
    }

    @Test("Crossword sync combines revealed clues independently of the winning grid")
    func crosswordConflictPreservesHints() {
        var phone = UserProgress(puzzleId: "puzzle", size: 9)
        phone.hintedClueIds = [1, 2]
        phone.hintsUsed = 2
        var web = phone
        web.entries[0][0] = "A"
        web.hintedClueIds = [2, 3]

        let merged = CloudProgressRanking.preservingCrosswordMetadata(from: phone, in: web)
        #expect(merged.entries == web.entries)
        #expect(merged.hintedClueIds == [1, 2, 3])
        #expect(merged.hintsUsed == 3)
        #expect(CloudProgressRanking.preservingCrosswordMetadata(from: phone, in: merged) == merged)

        phone.hintedClueIds = []
        phone.hintsUsed = 5
        let legacy = CloudProgressRanking.preservingCrosswordMetadata(from: phone, in: merged)
        #expect(legacy.hintedClueIds == merged.hintedClueIds)
        #expect(legacy.hintsUsed == 5)
    }

    @Test("A cloud grid conflict retains the higher release-day score")
    func crosswordConflictPreservesReleaseDayScore() {
        var local = UserProgress(puzzleId: "daily-9", size: 9, puzzleDate: "2026-08-09", totalClues: 21)
        local.completedClueIds = [1]
        local.releaseDateScore = 3

        var remote = UserProgress(puzzleId: "daily-9", size: 9, puzzleDate: "2026-08-09", totalClues: 21)
        remote.completedClueIds = [1, 2, 3]

        let reconciled = CloudProgressRanking.preservingReleaseDateScore(from: local, in: remote)

        #expect(reconciled.completedClueIds == [1, 2, 3])
        #expect(reconciled.releaseDateScore == 3)
    }
}
