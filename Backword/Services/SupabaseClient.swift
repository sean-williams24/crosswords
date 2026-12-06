//  SupabaseClient.swift

import AuthenticationServices
import Foundation
import OSLog
import StoreKit
import Supabase

protocol SupabaseClientProtocol {
    func fetchTodaysBackword() async throws -> BackwordWord
    func fetchBackwordArchive() async throws -> [BackwordWord]
    func fetchBackwordArchiveMonths() async throws -> [ArchiveMonth]
    func fetchBackwords(for month: ArchiveMonth) async throws -> [BackwordWord]
}

/// Converts a Supabase Edge Function failure into the safe diagnostic message
/// returned by our server. This lets an account holder act on a bad Apple API
/// configuration without exposing transaction data in the app.
enum AccountFunctionError {
    static func message(for error: Error) -> String {
        guard case let FunctionsError.httpError(code, data) = error else {
            return error.localizedDescription
        }

        let body = String(data: data, encoding: .utf8)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if let body, !body.isEmpty {
            return body
        }
        return "Subscription linking failed (server returned \(code))."
    }
}

enum AccountFunctionRequest {
    /// Edge Functions that mutate account-owned data must use the current
    /// Supabase session token, rather than the public project key.
    static func authenticatedHeaders(accessToken: String) -> [String: String] {
        ["Authorization": "Bearer \(accessToken)"]
    }
}

enum AccountErrorPresentation {
    /// SwiftUI cancels view-scoped tasks when their view is replaced or
    /// dismissed. That is expected control flow, not an account failure.
    static func shouldPresent(_ error: Error, taskIsCancelled: Bool = Task.isCancelled) -> Bool {
        !taskIsCancelled && !(error is CancellationError)
    }
}

/// A cached session is not proof that its account still exists. The app checks
/// the Auth user endpoint before syncing, and only clears local state when the
/// server has explicitly rejected that session or user.
enum AccountSessionValidation {
    static func requiresLocalSignOut(for error: Error) -> Bool {
        guard let authError = error as? AuthError else { return false }

        switch authError {
        case .sessionMissing:
            return true
        case let .api(_, errorCode, _, response):
            return errorCode == .userNotFound || [401, 404].contains(response.statusCode)
        default:
            return false
        }
    }
}

enum AccountDeletionPresentation {
    static let title = "Your Intervls account was deleted"
    static let message = "Your Intervls account, cloud-synced game progress, stats, and rating were deleted. This device has been signed out and is now playing as a guest. Your Apple subscription and game data stored locally on this device were not deleted. Any web subscription will stop renewing and cannot unlock this deleted account."
}

enum AccountSignInProvider: Equatable {
    case apple
    case google

    var name: String {
        switch self {
        case .apple: "Apple"
        case .google: "Google"
        }
    }
}

struct AccountSignInError: Equatable {
    let title: String
    let message: String
}

/// Maps provider and network failures to safe, actionable sign-in copy. The
/// underlying error is still logged by AccountService for diagnosis.
enum AccountSignInErrorPresentation {
    static let title = "Couldn't sign in"
    static let offlineMessage = "Check your internet connection and try again."

    static func error(for error: Error, provider: AccountSignInProvider) -> AccountSignInError? {
        guard shouldPresent(error) else { return nil }

        if isOffline(error) {
            return AccountSignInError(title: title, message: offlineMessage)
        }

        return AccountSignInError(
            title: title,
            message: "We couldn't complete \(provider.name) sign-in. Please try again or use the other option."
        )
    }

    private static func shouldPresent(_ error: Error) -> Bool {
        guard AccountErrorPresentation.shouldPresent(error) else { return false }
        let nsError = error as NSError
        return !isAppleCancellation(nsError) && !isGoogleCancellation(nsError)
    }

    private static func isOffline(_ error: Error) -> Bool {
        let nsError = error as NSError
        return nsError.domain == NSURLErrorDomain
    }

    private static func isAppleCancellation(_ error: NSError) -> Bool {
        error.domain == ASAuthorizationError.errorDomain
            && error.code == ASAuthorizationError.canceled.rawValue
    }

    private static func isGoogleCancellation(_ error: NSError) -> Bool {
        // Google Sign-In reports a user-dismissed account picker with this
        // documented domain/code pair. It is expected interaction, not an error.
        error.domain == "com.google.GIDSignIn" && error.code == -5
    }
}

private enum AccountSignInInputError: Error {
    case missingAppleCredential
}

#if DEBUG
enum AccountSignInErrorPreview: CaseIterable {
    case apple
    case google
    case offline

    var error: AccountSignInError {
        switch self {
        case .apple:
            AccountSignInError(
                title: AccountSignInErrorPresentation.title,
                message: "We couldn't complete Apple sign-in. Please try again or use the other option."
            )
        case .google:
            AccountSignInError(
                title: AccountSignInErrorPresentation.title,
                message: "We couldn't complete Google sign-in. Please try again or use the other option."
            )
        case .offline:
            AccountSignInError(
                title: AccountSignInErrorPresentation.title,
                message: AccountSignInErrorPresentation.offlineMessage
            )
        }
    }
}
#endif

final class SupabaseClient: SupabaseClientProtocol {
    static let shared = SupabaseClient()
    private let dateFormatting = DateFormatting()
    let client: Supabase.SupabaseClient
    private let baseURL = Secrets.supabaseURL
    private let apiKey = Secrets.supabaseAnonKey

    init() {
        self.client = Supabase.SupabaseClient(supabaseURL: URL(string: baseURL)!, supabaseKey: apiKey)
    }

    func fetchTodaysBackword() async throws -> BackwordWord {
        let row: BackwordRow = try await client
            .from("backword_words")
            .select()
            .eq("date", value: today)
            .single()
            .execute()
            .value

        return row.toBackwordWord
    }

    func fetchBackwordArchive() async throws -> [BackwordWord] {
        let rows: [BackwordRow] = try await client
            .from("backword_words")
            .select()
            .lte("date", value: today)       // Equivalent to date=lte.\(today)
            .order("date", ascending: false) // Equivalent to order=date.desc
            .limit(90)                       // Equivalent to limit=90
            .execute()
            .value

        return rows.map { $0.toBackwordWord }
    }

    func fetchBackwordArchiveMonths() async throws -> [ArchiveMonth] {
        let rows: [BackwordDateRow] = try await client
            .from("backword_words")
            .select("date")
            .lte("date", value: today)
            .order("date", ascending: false)
            .execute()
            .value

        return Array(Set(rows.compactMap { ArchiveMonth.from(dateString: $0.date) })).sorted(by: >)
    }

    func fetchBackwords(for month: ArchiveMonth) async throws -> [BackwordWord] {
        let range = month.dateRange()
        let upperBound = min(range.upperBound, today)
        guard range.lowerBound <= upperBound else { return [] }

        let rows: [BackwordRow] = try await client
            .from("backword_words")
            .select()
            .gte("date", value: range.lowerBound)
            .lte("date", value: upperBound)
            .order("date", ascending: false)
            .execute()
            .value

        return rows.map { $0.toBackwordWord }
    }

    private var today: String {
        dateFormatting.todayString()
    }
}

// MARK: - Account session

@MainActor
final class AccountService: ObservableObject {
    @Published private(set) var session: Session?
    @Published private(set) var isLoading = true
    @Published private(set) var isSyncing = false
    @Published private(set) var isProUser = false
    @Published private(set) var proExpirationDate: Date?
    @Published private(set) var errorMessage: String?
    @Published private(set) var signInError: AccountSignInError?
    @Published private(set) var localProLinkedElsewhere = false
    @Published private(set) var syncRevision = 0
    @Published private(set) var accountDeletionNotice: String?

    private let client: Supabase.SupabaseClient
    private let logger = Logger(
        subsystem: Bundle.main.bundleIdentifier ?? "Backword",
        category: "account"
    )
    private var authStateTask: Task<Void, Never>?
    private var accountRefreshTask: (id: UUID, accountID: UUID?, task: Task<Void, Never>)?
    private var pendingGuestBackword: [BackwordProgress] = []
    private var pendingGuestMidword: [MidwordProgress] = []
    private var pendingGuestCrosswords: [UserProgress] = []
    private var pendingGuestAnagrams: [AnagramProgress] = []

    private struct AppleEntitlementClaimRequest: Encodable {
        let transactionID: String
        let originalTransactionID: String
        let signedTransactionInfo: String
    }

    init(client: Supabase.SupabaseClient = SupabaseClient.shared.client) {
        self.client = client
        session = client.auth.currentSession
        activateProgressPersistence(for: session)
        isLoading = false
        observeAuthState()
        Task { await refreshAccountData() }
    }

    deinit {
        authStateTask?.cancel()
        accountRefreshTask?.task.cancel()
    }

    var userID: UUID? { session?.user.id }
    var email: String? { session?.user.email }
    var isSignedIn: Bool { session != nil }
    var purchaseAccountToken: UUID? { userID }

    @discardableResult
    func signInWithApple(idToken: String, fullName: PersonNameComponents?) async -> Bool {
        await performAuthentication(provider: .apple) {
            _ = try await self.client.auth.signInWithIdToken(
                credentials: .init(provider: .apple, idToken: idToken)
            )
            if let fullName, !fullName.formatted().isEmpty {
                _ = try? await self.client.auth.update(
                    user: UserAttributes(data: ["full_name": .string(fullName.formatted())])
                )
            }
        }
    }

    @discardableResult
    func signInWithGoogle() async -> Bool {
        await performAuthentication(provider: .google) {
            let idToken = try await GoogleNativeSignInService.shared.signIn()
            _ = try await self.client.auth.signInWithIdToken(
                credentials: .init(provider: .google, idToken: idToken)
            )
        }
    }

    func recordAppleSignInFailure(_ error: Error? = nil) {
        let failure = error ?? AccountSignInInputError.missingAppleCredential
        presentSignInError(failure, provider: .apple)
    }

    #if DEBUG
    func setDebugSignInErrorPreview(_ preview: AccountSignInErrorPreview?) {
        signInError = preview?.error
    }
    #endif

    /// Completes browser-based Supabase auth redirects. Native Apple and Google
    /// sign-in exchange their identity tokens directly and do not use this path.
    func handleAuthRedirect(_ url: URL) async {
        guard url.scheme == Self.redirectURL.scheme else { return }
        do {
            _ = try await client.auth.session(from: url)
        } catch {
            presentError(error, operation: "auth redirect")
        }
    }

    func signOut() async {
        do {
            try await client.auth.signOut()
            session = nil
            activateProgressPersistence(for: nil)
            isProUser = false
            proExpirationDate = nil
            localProLinkedElsewhere = false
            errorMessage = nil
        } catch {
            presentError(error, operation: "sign out")
        }
    }

    func deleteAccount() async -> Bool {
        do {
            try await client.functions.invoke("delete-account")
            // The delete endpoint may already revoke the current session.
            // Clearing local account state must still succeed in that case.
            try? await client.auth.signOut()
            session = nil
            activateProgressPersistence(for: nil)
            isProUser = false
            proExpirationDate = nil
            localProLinkedElsewhere = false
            accountDeletionNotice = AccountDeletionPresentation.message
            return true
        } catch {
            presentError(error, operation: "account deletion")
            return false
        }
    }

    func dismissAccountDeletionNotice() {
        accountDeletionNotice = nil
    }

    func refreshGameProgress(
        _ game: CloudGameType, contentKey: String, accountID: UUID,
        canRestore: @MainActor () -> Bool, restore: @MainActor () -> Bool
    ) async {
        guard userID == accountID,
              await ProgressCloudSync.shared.refreshGameProgress(
                  game, contentKey: contentKey, accountID: accountID.uuidString, canRestore: canRestore
              ),
              !Task.isCancelled, userID == accountID, restore() else { return }
        syncRevision &+= 1
    }

    func refreshAccountData() async {
        if let accountRefreshTask {
            await accountRefreshTask.task.value
            if accountRefreshTask.accountID != userID {
                if self.accountRefreshTask?.id == accountRefreshTask.id { self.accountRefreshTask = nil }
                await refreshAccountData()
            }
            return
        }

        let guestBackword = pendingGuestBackword
        let guestMidword = pendingGuestMidword
        let guestCrosswords = pendingGuestCrosswords
        let guestAnagrams = pendingGuestAnagrams
        pendingGuestBackword = []
        pendingGuestMidword = []
        pendingGuestCrosswords = []
        pendingGuestAnagrams = []
        let refreshID = UUID()
        let accountID = userID
        let task = Task<Void, Never> { @MainActor [weak self] in
            guard let self else { return }
            await self.performAccountRefresh(
                accountID: accountID,
                guestBackword: guestBackword,
                guestMidword: guestMidword,
                guestCrosswords: guestCrosswords,
                guestAnagrams: guestAnagrams
            )
        }
        accountRefreshTask = (id: refreshID, accountID: accountID, task: task)
        await task.value

        // A caller that was waiting on an earlier task must not clear a
        // refresh that started after it resumed.
        if accountRefreshTask?.id == refreshID {
            accountRefreshTask = nil
        }
    }

    private func performAccountRefresh(
        accountID: UUID?,
        guestBackword: [BackwordProgress],
        guestMidword: [MidwordProgress],
        guestCrosswords: [UserProgress],
        guestAnagrams: [AnagramProgress]
    ) async {
        guard let accountID, userID == accountID else { return }

        do {
            let user = try await client.auth.user()
            guard user.id == accountID, userID == accountID else { return }
        } catch {
            guard userID == accountID else { return }
            if AccountSessionValidation.requiresLocalSignOut(for: error) {
                await clearUnavailableAccountSession()
            } else {
                // Keep the claimed guest records queued for the next online
                // account refresh; a transient validation error is not a sync.
                pendingGuestBackword = guestBackword
                pendingGuestMidword = guestMidword
                pendingGuestCrosswords = guestCrosswords
                pendingGuestAnagrams = guestAnagrams
                if AccountErrorPresentation.shouldPresent(error) {
                    logger.error("Account session validation could not reach the server: \(error.localizedDescription, privacy: .public)")
                }
            }
            return
        }

        errorMessage = nil
        do {
            isSyncing = true
            defer { isSyncing = false }
            let started = ContinuousClock.now
            let migrated = await ProgressCloudSync.shared.sync(
                accountID: accountID.uuidString,
                guestBackword: guestBackword,
                guestMidword: guestMidword,
                guestCrosswords: guestCrosswords,
                guestAnagrams: guestAnagrams
            )
            guard userID == accountID else { return }
            pendingGuestBackword = guestBackword.filter { !migrated.backword.contains($0.date) }
            pendingGuestMidword = guestMidword.filter { !migrated.midword.contains($0.date) }
            pendingGuestCrosswords = guestCrosswords.filter { !migrated.crosswords.contains($0.puzzleId) }
            pendingGuestAnagrams = guestAnagrams.filter { !migrated.anagrams.contains($0.date) }
            syncRevision &+= 1
            logger.info("Game progress sync finished in \(String(describing: started.duration(to: .now)), privacy: .public)")
        }
        let entitlementStarted = ContinuousClock.now
        await claimCurrentAppleEntitlements()
        guard userID == accountID else { return }
        await refreshProEntitlement()
        logger.info("Account Pro refresh finished in \(String(describing: entitlementStarted.duration(to: .now)), privacy: .public)")
    }

    /// Existing subscribers can attach a verified current StoreKit transaction
    /// after they create an account. The Edge Function validates the data with
    /// Apple before it creates the account association.
    func claimCurrentAppleEntitlements() async {
        guard isSignedIn else { return }

        let accessToken: String
        do {
            // Ask Auth for the current token so a token refresh is reflected
            // in this protected Function request immediately.
            accessToken = try await client.auth.session.accessToken
        } catch {
            guard AccountErrorPresentation.shouldPresent(error) else { return }
            logger.error("Account entitlement claim could not read the current session: \(error.localizedDescription, privacy: .public)")
            errorMessage = "Your account session has expired. Please sign in again."
            return
        }

        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result,
                  StoreService.grantsProAccess(
                    productID: transaction.productID,
                    revocationDate: transaction.revocationDate,
                    expirationDate: transaction.expirationDate
                  ) else { continue }

            let request = AppleEntitlementReconciliation(
                transactionID: String(transaction.id),
                originalTransactionID: String(transaction.originalID),
                // The signed JWS belongs to StoreKit's verification result,
                // rather than the unwrapped Transaction payload.
                signedTransactionInfo: result.jwsRepresentation
            )
            await claimAppleEntitlement(request, accessToken: accessToken)
        }
    }

    /// Reconciles a verified StoreKit revocation immediately instead of waiting
    /// for a later profile refresh or an App Store Server Notification delivery.
    func reconcileAppleEntitlement(_ reconciliation: AppleEntitlementReconciliation) async {
        guard isSignedIn else { return }

        let accessToken: String
        do {
            accessToken = try await client.auth.session.accessToken
        } catch {
            guard AccountErrorPresentation.shouldPresent(error) else { return }
            logger.error("Account entitlement reconciliation could not read the current session: \(error.localizedDescription, privacy: .public)")
            errorMessage = "Your account session has expired. Please sign in again."
            return
        }

        await claimAppleEntitlement(reconciliation, accessToken: accessToken)
        await refreshProEntitlement()
    }

    private func claimAppleEntitlement(
        _ reconciliation: AppleEntitlementReconciliation,
        accessToken: String
    ) async {
        let request = AppleEntitlementClaimRequest(
            transactionID: reconciliation.transactionID,
            originalTransactionID: reconciliation.originalTransactionID,
            signedTransactionInfo: reconciliation.signedTransactionInfo
        )

        do {
            try await client.functions.invoke(
                "claim-apple-entitlement",
                options: FunctionInvokeOptions(
                    headers: AccountFunctionRequest.authenticatedHeaders(accessToken: accessToken),
                    body: request
                )
            )
            localProLinkedElsewhere = false
        } catch {
            // A failed reconciliation must not prevent local StoreKit access.
            // The account sheet keeps the server's safe diagnostic available
            // to retry or correct Apple API configuration.
            let message = AccountFunctionError.message(for: error)
            let linkedPurchaseMessage = AccountEntitlementPresentation.linkedPurchaseErrorMessage(message)
            localProLinkedElsewhere = linkedPurchaseMessage != nil
            presentError(error, operation: "Apple entitlement claim", message: linkedPurchaseMessage ?? message)
        }
    }

    private func refreshProEntitlement() async {
        struct Entitlement: Decodable {
            let isPro: Bool
            let expiresAt: Date?

            enum CodingKeys: String, CodingKey {
                case isPro = "is_pro"
                case expiresAt = "expires_at"
            }
        }

        do {
            let result: [Entitlement] = try await client
                .rpc("current_user_pro_entitlement")
                .execute()
                .value
            let entitlement = result.first
            isProUser = entitlement?.isPro ?? false
            proExpirationDate = entitlement?.expiresAt
        } catch {
            presentError(error, operation: "account Pro entitlement refresh")
        }
    }

    private func observeAuthState() {
        authStateTask = Task { [weak self] in
            guard let self else { return }
            for await (_, newSession) in client.auth.authStateChanges {
                self.applySession(newSession)
                self.refreshAccountDataInBackground()
            }
        }
    }

    private func performAuthentication(
        provider: AccountSignInProvider,
        _ action: @escaping @Sendable () async throws -> Void
    ) async -> Bool {
        isLoading = true
        signInError = nil
        defer { isLoading = false }
        do {
            try await action()
            // The authenticated session is enough to leave the sign-in sheet.
            // Progress migration, cloud reconciliation, and entitlements are
            // deliberately non-blocking and update the rating surface when done.
            applySession(client.auth.currentSession)
            if session != nil {
                BackwordAnalyticsService.shared.log(.signInSucceeded())
            }
            refreshAccountDataInBackground()
            return true
        } catch {
            presentSignInError(error, provider: provider)
            return false
        }
    }

    private func presentSignInError(_ error: Error, provider: AccountSignInProvider) {
        guard let presentation = AccountSignInErrorPresentation.error(for: error, provider: provider) else {
            return
        }
        logger.error("Account \(provider.name, privacy: .public) sign-in failed: \(error.localizedDescription, privacy: .public)")
        signInError = presentation
    }

    private func presentError(_ error: Error, operation: String, message: String? = nil) {
        guard AccountErrorPresentation.shouldPresent(error) else { return }
        let displayedMessage = message ?? error.localizedDescription
        logger.error("Account \(operation, privacy: .public) failed: \(displayedMessage, privacy: .public)")
        errorMessage = displayedMessage
    }

    private static let redirectURL = URL(string: "backword://login-callback")!

    private func applySession(_ newSession: Session?) {
        let accountID = newSession?.user.id.uuidString
        let transition = AccountSessionTransition(
            activePersistenceAccountID: ProgressStorageNamespace.accountID,
            newAccountID: accountID
        )
        session = newSession
        errorMessage = nil
        signInError = nil
        if newSession == nil {
            isProUser = false
            proExpirationDate = nil
            localProLinkedElsewhere = false
        }
        guard transition.requiresPersistenceActivation else { return }
        activateProgressPersistence(for: newSession)
    }

    private func clearUnavailableAccountSession() async {
        // The server has already rejected the account, so local sign-out is
        // sufficient and must not depend on a successful logout response.
        try? await client.auth.signOut(scope: .local)
        applySession(nil)
        accountDeletionNotice = AccountDeletionPresentation.message
    }

    private func refreshAccountDataInBackground() {
        Task { [weak self] in
            await self?.refreshAccountData()
        }
    }

    private func activateProgressPersistence(for newSession: Session?) {
        let isMigratingGuestProgress = ProgressStorageNamespace.accountID == nil && newSession != nil
        let candidateGuestBackword = isMigratingGuestProgress ? BackwordProgress.loadAll() : []
        let candidateGuestMidword = isMigratingGuestProgress ? MidwordProgress.loadAll() : []
        let candidateGuestCrosswords = isMigratingGuestProgress ? UserProgress.loadAll() : []
        let candidateGuestAnagrams = isMigratingGuestProgress ? AnagramProgress.loadAll() : []
        let accountID = newSession?.user.id.uuidString
        let mayMigrateGuestProgress = accountID.map { accountID in
            (!candidateGuestAnagrams.isEmpty || !candidateGuestBackword.isEmpty || !candidateGuestMidword.isEmpty || !candidateGuestCrosswords.isEmpty)
                && ProgressStorageNamespace.claimGuestMigration(for: accountID)
        } ?? false
        let guestBackword = mayMigrateGuestProgress ? candidateGuestBackword : []
        let guestMidword = mayMigrateGuestProgress ? candidateGuestMidword : []
        let guestCrosswords = mayMigrateGuestProgress
            ? AccountProgressMigration.captureGuestReleaseDateScores(candidateGuestCrosswords, rating: OverallRating.load())
            : []
        ProgressStorageNamespace.activate(accountID: newSession?.user.id.uuidString)
        pendingGuestBackword = guestBackword
        pendingGuestMidword = guestMidword
        pendingGuestCrosswords = guestCrosswords
        pendingGuestAnagrams = mayMigrateGuestProgress ? candidateGuestAnagrams : []
    }

}

struct AccountSessionTransition: Equatable {
    let activePersistenceAccountID: String?
    let newAccountID: String?

    var requiresPersistenceActivation: Bool {
        activePersistenceAccountID != newAccountID
    }
}

enum AccountProgressMigration {
    /// Old guest builds kept release-window points only in OverallRating. On
    /// first account sign-in, copy those values onto the real puzzle records
    /// before upload so progress and score travel together from then on.
    static func captureGuestReleaseDateScores(
        _ progressRecords: [UserProgress],
        rating: OverallRating
    ) -> [UserProgress] {
        progressRecords.map { captureLegacyReleaseDateScore(in: $0, rating: rating) }
    }

    /// Converts an older account-local aggregate into snapshots before that
    /// aggregate is discarded. Only empty snapshots are filled: once a score
    /// is captured, later Archive play cannot alter it.
    @discardableResult
    static func persistLegacyReleaseDateScores(
        in progressRecords: [UserProgress],
        rating: OverallRating
    ) -> [UserProgress] {
        progressRecords.map { progress in
            let captured = captureLegacyReleaseDateScore(in: progress, rating: rating)
            if captured.releaseDateScore != progress.releaseDateScore {
                captured.save()
            }
            return captured
        }
    }

    private static func captureLegacyReleaseDateScore(
        in progress: UserProgress,
        rating: OverallRating
    ) -> UserProgress {
        guard progress.releaseDateScore == 0,
              let date = progress.puzzleDate else { return progress }
        var captured = progress
        let category: RatingGameCategory = progress.isWeekly == true ? .weeklyCrossword : .dailyCrossword
        captured.releaseDateScore = rating.score(for: category, date: date)
        return captured
    }
}

// MARK: - Cloud progress

enum CloudGameType: String {
    case backword
    case midword
    case dailyCrossword = "daily_crossword"
    case weeklyCrossword = "weekly_crossword"
    case anagram
}

@MainActor
final class ProgressCloudSync {
    static let shared = ProgressCloudSync()

    private struct PendingBackwordUpload {
        let accountID: String
        let progress: BackwordProgress
    }

    private struct PendingCrosswordUpload {
        let accountID: String
        let progress: UserProgress
    }

    private struct PendingMidwordUpload {
        let accountID: String
        let progress: MidwordProgress
    }

    private struct PendingAnagramUpload {
        let accountID: String
        let progress: AnagramProgress
    }

    private let client = SupabaseClient.shared.client
    private let iso8601: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        // JavaScript's Date#toISOString always includes milliseconds, so the
        // shared payload needs fractional-second parsing on iOS as well.
        formatter.formatOptions.insert(.withFractionalSeconds)
        return formatter
    }()
    private var scheduledUploadTask: Task<Void, Never>?
    private var pendingBackword: [String: PendingBackwordUpload] = [:]
    private var pendingMidword: [String: PendingMidwordUpload] = [:]
    private var pendingCrosswords: [String: PendingCrosswordUpload] = [:]
    private var pendingAnagrams: [String: PendingAnagramUpload] = [:]

    private init() {}

    func scheduleUpload(_ progress: BackwordProgress) {
        guard let accountID = ProgressStorageNamespace.accountID else { return }
        pendingBackword["\(accountID):\(progress.date)"] = PendingBackwordUpload(
            accountID: accountID,
            progress: progress
        )
        scheduleFlush(immediately: progress.isComplete)
    }

    func scheduleUpload(_ progress: UserProgress) {
        guard let accountID = ProgressStorageNamespace.accountID else { return }
        pendingCrosswords["\(accountID):\(progress.puzzleId)"] = PendingCrosswordUpload(
            accountID: accountID,
            progress: progress
        )
        scheduleFlush(immediately: progress.isComplete || progress.gaveUpAt != nil)
    }

    func scheduleUpload(_ progress: MidwordProgress) {
        guard let accountID = ProgressStorageNamespace.accountID else { return }
        pendingMidword["\(accountID):\(progress.date)"] = PendingMidwordUpload(
            accountID: accountID, progress: progress
        )
        scheduleFlush(immediately: progress.isComplete)
    }

    func scheduleUpload(_ progress: AnagramProgress) {
        guard let accountID = ProgressStorageNamespace.accountID else { return }
        pendingAnagrams["\(accountID):\(progress.date)"] = PendingAnagramUpload(accountID: accountID, progress: progress)
        scheduleFlush(immediately: progress.isComplete)
    }

    /// Called when the app backgrounds and before a full pull. Failed records
    /// intentionally stay in these account-scoped local files and are retried
    /// on the next foreground/connection sync.
    func flushPendingUploads() async {
        scheduledUploadTask = nil

        guard let activeAccountID = ProgressStorageNamespace.accountID else { return }

        let backword = pendingBackword
        let midword = pendingMidword
        let crosswords = pendingCrosswords
        for (key, pending) in backword where pending.accountID == activeAccountID {
            guard ProgressStorageNamespace.accountID == pending.accountID else { return }
            if await upload(pending.progress), ProgressStorageNamespace.accountID == pending.accountID {
                pendingBackword.removeValue(forKey: key)
            }
        }
        for (key, pending) in crosswords where pending.accountID == activeAccountID {
            guard ProgressStorageNamespace.accountID == pending.accountID else { return }
            if await upload(pending.progress), ProgressStorageNamespace.accountID == pending.accountID,
               pendingCrosswords[key]?.progress == pending.progress {
                pendingCrosswords.removeValue(forKey: key)
            }
        }
        for (key, pending) in midword where pending.accountID == activeAccountID {
            guard ProgressStorageNamespace.accountID == pending.accountID else { return }
            if await upload(pending.progress), ProgressStorageNamespace.accountID == pending.accountID,
               pendingMidword[key]?.progress == pending.progress {
                pendingMidword.removeValue(forKey: key)
            }
        }
        let anagrams = pendingAnagrams
        for (key, pending) in anagrams where pending.accountID == activeAccountID {
            guard ProgressStorageNamespace.accountID == pending.accountID else { return }
            if await upload(pending.progress), ProgressStorageNamespace.accountID == pending.accountID,
               pendingAnagrams[key]?.progress == pending.progress {
                pendingAnagrams.removeValue(forKey: key)
            }
        }
    }

    func refreshGameProgress(
        _ game: CloudGameType, contentKey: String, accountID: String, canRestore: @MainActor () -> Bool
    ) async -> Bool {
        guard isActive(accountID), canRestore(), !contentKey.isEmpty else { return false }
        switch game {
        case .backword:
            return await fetchGameProgress(CloudBackwordPayload.self, apply: applyBackword)
        case .midword:
            return await fetchGameProgress(CloudMidwordPayload.self, apply: applyMidword)
        case .dailyCrossword, .weeklyCrossword:
            return await fetchGameProgress(CloudCrosswordPayload.self, apply: applyCrosswords)
        case .anagram:
            guard contentKey != "review" else { return false }
            return await fetchGameProgress(CloudAnagramPayload.self, apply: applyAnagrams)
        }

        func fetchGameProgress<Payload: CloudProgressPayload>(
            _ type: Payload.Type, apply: @MainActor ([Payload], String, Bool) async -> Void
        ) async -> Bool {
            guard let rows: [CloudProgressRow<Payload>] = try? await client
                .from("game_progress")
                .select("payload")
                .eq("user_id", value: accountID)
                .eq("game_type", value: game.rawValue)
                .eq("content_key", value: contentKey)
                .limit(1)
                .execute().value,
                let payload = rows.first?.payload, payload.contentKey == contentKey,
                isActive(accountID), canRestore() else { return false }
            await apply([payload], accountID, false)
            return isActive(accountID) && canRestore()
        }
    }

    func sync(
        accountID: String, guestBackword: [BackwordProgress], guestMidword: [MidwordProgress],
        guestCrosswords: [UserProgress], guestAnagrams: [AnagramProgress]
    ) async -> (backword: Set<String>, midword: Set<String>, crosswords: Set<String>, anagrams: Set<String>) {
        guard isActive(accountID) else { return ([], [], [], []) }
        await flushPendingUploads()
        guard isActive(accountID) else { return ([], [], [], []) }

        async let backword = syncGame(
            CloudBackwordPayload.self, gameType: .backword, accountID: accountID,
            local: BackwordProgress.loadAll, guest: guestBackword,
            upload: upload, apply: applyBackword
        )
        async let midword = syncGame(
            CloudMidwordPayload.self, gameType: .midword, accountID: accountID,
            local: MidwordProgress.loadAll, guest: guestMidword,
            upload: upload, apply: applyMidword
        )
        async let dailyCrosswords = syncCrosswords(isWeekly: false, accountID: accountID, guest: guestCrosswords)
        async let weeklyCrosswords = syncCrosswords(isWeekly: true, accountID: accountID, guest: guestCrosswords)
        async let anagram = syncGame(
            CloudAnagramPayload.self, gameType: .anagram, accountID: accountID,
            local: { AnagramProgress.loadAll().filter { $0.date != "review" } }, guest: guestAnagrams,
            upload: upload, apply: applyAnagrams
        )

        let (backwordDates, midwordDates, dailyIDs, weeklyIDs, anagramDates) =
            await (backword, midword, dailyCrosswords, weeklyCrosswords, anagram)
        guard isActive(accountID) else { return ([], [], [], []) }
        let crosswordIDs = dailyIDs.union(weeklyIDs)
        removeSuccessfullyMigratedGuestProgress(
            backwordDates: backwordDates, midwordDates: midwordDates,
            crosswordIDs: crosswordIDs, anagramDates: anagramDates,
            activeAccountID: accountID
        )
        return (backwordDates, midwordDates, crosswordIDs, anagramDates)
    }

    private func syncCrosswords(isWeekly: Bool, accountID: String, guest: [UserProgress]) async -> Set<String> {
        func matchesType(_ progress: UserProgress) -> Bool {
            progress.puzzleDate != nil && (progress.isWeekly == true) == isWeekly
        }
        return await syncGame(
            CloudCrosswordPayload.self, gameType: isWeekly ? .weeklyCrossword : .dailyCrossword,
            accountID: accountID, local: { UserProgress.loadAll().filter(matchesType) },
            guest: guest.filter(matchesType), upload: upload, apply: applyCrosswords
        )
    }

    private func syncGame<Payload: CloudProgressPayload>(
        _ type: Payload.Type, gameType: CloudGameType, accountID: String,
        local: () -> [Payload.Progress], guest: [Payload.Progress],
        upload: (Payload.Progress) async -> Bool, apply: @MainActor ([Payload], String, Bool) async -> Void
    ) async -> Set<String> {
        guard let cloud = await fetchProgress(type, gameType: gameType, accountID: accountID),
              isActive(accountID) else { return [] }

        let snapshot = CloudProgressSnapshot(cloud, formatter: iso8601)
        var uploadedLocal: [String: Payload] = [:]
        var failedKeys: Set<String> = []
        for progress in local() {
            let payload = Payload(progress, formatter: iso8601)
            guard !snapshot.contains(payload) else { continue }
            guard isActive(accountID) else { return [] }
            if await upload(progress) {
                uploadedLocal[payload.contentKey] = payload
            } else {
                failedKeys.insert(payload.contentKey)
            }
        }

        var updatedCloud = !uploadedLocal.isEmpty
        var migrated: Set<String> = []
        for progress in guest {
            guard isActive(accountID) else { return [] }
            let payload = Payload(progress, formatter: iso8601)
            if let uploaded = uploadedLocal[payload.contentKey], uploaded == payload {
                migrated.insert(payload.contentKey)
            } else if uploadedLocal[payload.contentKey] == nil && snapshot.contains(payload) {
                migrated.insert(payload.contentKey)
            } else if await upload(progress) {
                updatedCloud = true
                migrated.insert(payload.contentKey)
            }
        }

        // Re-read only after successful writes so the values we apply include
        // the server's conflict resolution. A failed write remains local.
        let latest = updatedCloud ? await fetchProgress(type, gameType: gameType, accountID: accountID) : cloud
        if let latest, isActive(accountID) {
            await apply(latest.filter { !failedKeys.contains($0.contentKey) }, accountID, true)
        }
        return migrated
    }

    private func fetchProgress<Payload: CloudProgressPayload>(
        _ type: Payload.Type, gameType: CloudGameType, accountID: String
    ) async -> [Payload]? {
        var payloads: [Payload] = []
        let pageSize = 500
        while isActive(accountID) {
            let offset = payloads.count
            guard let page: PostgrestResponse<[CloudProgressRow<Payload>]> = try? await client
                .from("game_progress")
                .select("payload", count: .exact)
                .eq("user_id", value: accountID)
                .eq("game_type", value: gameType.rawValue)
                .order("content_key")
                .range(from: offset, to: offset + pageSize - 1)
                .execute(),
                isActive(accountID) else { return nil }
            payloads.append(contentsOf: page.value.map(\.payload))
            if page.value.isEmpty || page.count.map({ payloads.count >= $0 }) == true { return payloads }
        }
        return nil
    }

    private func isActive(_ accountID: String) -> Bool {
        !Task.isCancelled
            && ProgressStorageNamespace.accountID == accountID
            && client.auth.currentSession?.user.id.uuidString == accountID
    }

    private func scheduleFlush(immediately: Bool) {
        scheduledUploadTask?.cancel()
        scheduledUploadTask = Task { [weak self] in
            if !immediately {
                try? await Task.sleep(for: .milliseconds(700))
            }
            guard !Task.isCancelled else { return }
            await self?.flushPendingUploads()
        }
    }

    @discardableResult
    private func upload(_ progress: AnagramProgress) async -> Bool {
        let payload = CloudAnagramPayload(progress, formatter: iso8601)
        let request = MergeProgressRequest(
            gameType: "anagram", contentKey: progress.date, releaseDate: progress.date,
            status: progress.outcome?.rawValue ?? "in_progress",
            progressRank: progress.isComplete ? 100 : progress.placementHistory.count,
            releaseScore: progress.releaseDateScore,
            clientUpdatedAt: payload.updatedAt,
            payload: payload
        )
        do {
            try await client.rpc("merge_game_progress", params: request).execute()
            return true
        } catch { return false }
    }

    private func applyAnagrams(_ payloads: [CloudAnagramPayload], accountID: String, repairCloud: Bool) async {
        for payload in payloads {
            guard isActive(accountID) else { return }
            guard let remote = payload.progress(formatter: iso8601) else { continue }
            if let local = AnagramProgress.load(date: remote.date), local.puzzleID == remote.puzzleID {
                let localPayload = CloudAnagramPayload(local, formatter: iso8601)
                if localPayload.matches(payload, formatter: iso8601) {
                    if localPayload.updatedAt != payload.updatedAt { remote.save() }
                    continue
                }
                let merged = AnagramProgress.merged(local, remote)
                if merged != local { merged.save() }
                if repairCloud, !CloudAnagramPayload(merged, formatter: iso8601).matches(payload, formatter: iso8601) {
                    await upload(merged)
                }
            } else {
                remote.save()
            }
        }
    }

    @discardableResult
    private func upload(_ progress: BackwordProgress) async -> Bool {
        let payload = CloudBackwordPayload(progress, formatter: iso8601)
        let request = MergeProgressRequest(
            gameType: "backword",
            contentKey: progress.date,
            releaseDate: progress.date,
            status: payload.status,
            progressRank: progress.guesses.count,
            releaseScore: progress.completedScore ?? 0,
            clientUpdatedAt: payload.updatedAt ?? "",
            payload: payload
        )
        do {
            try await client.rpc("merge_game_progress", params: request).execute()
            return true
        } catch {
            return false
        }
    }

    @discardableResult
    private func upload(_ progress: MidwordProgress) async -> Bool {
        let payload = CloudMidwordPayload(progress, formatter: iso8601)
        let request = MergeProgressRequest(
            gameType: "midword", contentKey: progress.date, releaseDate: progress.date,
            status: payload.status, progressRank: progress.guesses.count,
            releaseScore: progress.releaseDateScore, clientUpdatedAt: payload.updatedAt,
            payload: payload
        )
        do {
            try await client.rpc("merge_game_progress", params: request).execute()
            return true
        } catch { return false }
    }

    @discardableResult
    private func upload(_ progress: UserProgress) async -> Bool {
        guard let releaseDate = progress.puzzleDate else { return false }
        let payload = CloudCrosswordPayload(progress, formatter: iso8601)
        let status = progress.gaveUpAt != nil ? "gave_up" : (progress.isComplete ? "solved" : "in_progress")
        let rank = progress.completedClueIds.count * 100 + progress.entries.flatMap { $0 }.compactMap { $0 }.count
        let request = MergeProgressRequest(
            gameType: progress.isWeekly == true ? "weekly_crossword" : "daily_crossword",
            contentKey: progress.puzzleId,
            releaseDate: releaseDate,
            status: status,
            progressRank: rank,
            releaseScore: payload.releaseDateScore,
            clientUpdatedAt: payload.updatedAt,
            payload: payload
        )
        do {
            try await client.rpc("merge_game_progress", params: request).execute()
            return true
        } catch {
            return false
        }
    }

    private func applyBackword(_ payloads: [CloudBackwordPayload], accountID: String, repairCloud: Bool) async {
        for payload in payloads {
            guard isActive(accountID) else { return }
            guard var remote = payload.progress(formatter: iso8601) else { continue }
            if let local = BackwordProgress.load(date: remote.date) {
                remote.clueRevealed = local.clueRevealed
                let localPayload = CloudBackwordPayload(local, formatter: iso8601)
                if localPayload.matches(payload, formatter: iso8601) {
                    if localPayload.updatedAt != payload.updatedAt { remote.saveFromCloud() }
                    continue
                }
                if !CloudProgressRanking.shouldReplace(local: local, with: remote, formatter: iso8601) {
                    if repairCloud { await upload(local) }
                    continue
                }
            }
            remote.saveFromCloud()
        }
    }

    private func applyMidword(_ payloads: [CloudMidwordPayload], accountID: String, repairCloud: Bool) async {
        for payload in payloads {
            guard isActive(accountID) else { return }
            guard let remote = payload.progress(formatter: iso8601) else { continue }
            if let local = MidwordProgress.load(date: remote.date) {
                let localPayload = CloudMidwordPayload(local, formatter: iso8601)
                if localPayload.matches(payload, formatter: iso8601) {
                    if localPayload.updatedAt != payload.updatedAt { remote.saveFromCloud() }
                    continue
                }
                let merged = MidwordProgress.merged(local, remote)
                if merged != local { merged.saveFromCloud() }
                if repairCloud, !CloudMidwordPayload(merged, formatter: iso8601).matches(payload, formatter: iso8601) {
                    await upload(merged)
                }
            } else {
                remote.saveFromCloud()
            }
        }
    }

    private func applyCrosswords(_ payloads: [CloudCrosswordPayload], accountID: String, repairCloud: Bool) async {
        for payload in payloads {
            guard isActive(accountID) else { return }
            guard let decodedRemote = payload.progress(formatter: iso8601) else { continue }
            guard let storedLocal = UserProgress.load(puzzleId: decodedRemote.puzzleId) else {
                decodedRemote.saveFromCloud()
                continue
            }
            let localPayload = CloudCrosswordPayload(storedLocal, formatter: iso8601)
            if localPayload.matches(payload, formatter: iso8601) {
                if localPayload.updatedAt != payload.updatedAt { decodedRemote.saveFromCloud() }
                continue
            }
            let remote = CloudProgressRanking.preservingCrosswordMetadata(from: storedLocal, in: decodedRemote)
            let local = CloudProgressRanking.preservingCrosswordMetadata(from: decodedRemote, in: storedLocal)
            if CloudProgressRanking.shouldReplace(local: local, with: remote, formatter: iso8601) {
                remote.saveFromCloud()
                if repairCloud, remote != decodedRemote { await upload(remote) }
            } else {
                if local != storedLocal { local.saveFromCloud() }
                if repairCloud { await upload(local) }
            }
        }
    }

    private func removeSuccessfullyMigratedGuestProgress(
        backwordDates: Set<String>,
        midwordDates: Set<String>,
        crosswordIDs: Set<String>,
        anagramDates: Set<String>,
        activeAccountID: String
    ) {
        guard !anagramDates.isEmpty || !backwordDates.isEmpty || !midwordDates.isEmpty || !crosswordIDs.isEmpty else { return }
        guard ProgressStorageNamespace.accountID == activeAccountID else { return }
        ProgressStorageNamespace.activate(accountID: nil)
        for date in backwordDates { BackwordProgress.delete(date: date) }
        for date in midwordDates { MidwordProgress.delete(date: date) }
        for puzzleID in crosswordIDs { UserProgress.delete(puzzleId: puzzleID) }
        for date in anagramDates { AnagramProgress.delete(date: date) }
        if AnagramProgress.loadAll().isEmpty && BackwordProgress.loadAll().isEmpty && MidwordProgress.loadAll().isEmpty && UserProgress.loadAll().isEmpty {
            ProgressStorageNamespace.clearGuestMigrationClaim()
        }
        ProgressStorageNamespace.activate(accountID: activeAccountID)
    }
}

private struct MergeProgressRequest<Payload: Encodable>: Encodable {
    let gameType: String
    let contentKey: String
    let releaseDate: String
    let status: String
    let progressRank: Int
    let releaseScore: Int
    let clientUpdatedAt: String
    let payload: Payload

    enum CodingKeys: String, CodingKey {
        case gameType = "p_game_type"
        case contentKey = "p_content_key"
        case releaseDate = "p_release_date"
        case status = "p_status"
        case progressRank = "p_progress_rank"
        case releaseScore = "p_release_score"
        case clientUpdatedAt = "p_client_updated_at"
        case payload = "p_payload"
        case schemaVersion = "p_schema_version"
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(gameType, forKey: .gameType)
        try container.encode(contentKey, forKey: .contentKey)
        try container.encode(releaseDate, forKey: .releaseDate)
        try container.encode(1, forKey: .schemaVersion)
        try container.encode(status, forKey: .status)
        try container.encode(progressRank, forKey: .progressRank)
        try container.encode(releaseScore, forKey: .releaseScore)
        try container.encode(clientUpdatedAt, forKey: .clientUpdatedAt)
        try container.encode(payload, forKey: .payload)
    }
}

private struct CloudProgressRow<Payload: Decodable>: Decodable {
    let payload: Payload
}

protocol CloudProgressPayload: Codable, Equatable {
    associatedtype Progress
    var contentKey: String { get }
    var updatedAt: String { get set }
    init(_ progress: Progress, formatter: ISO8601DateFormatter)
    func progress(formatter: ISO8601DateFormatter) -> Progress?
}

extension CloudProgressPayload {
    func matches(_ cloud: Self, formatter: ISO8601DateFormatter) -> Bool {
        // Older restores rewrote the local update timestamp, even if the
        // downloaded save was identical. Compare the actual progress first.
        var local = self
        local.updatedAt = cloud.updatedAt
        if local == cloud { return true }
        guard let decoded = cloud.progress(formatter: formatter) else { return false }
        let normalized = Self(decoded, formatter: formatter)
        local.updatedAt = normalized.updatedAt
        return local == normalized
    }
}

struct CloudProgressSnapshot<Payload: CloudProgressPayload> {
    private let payloads: [String: Payload]
    private let formatter: ISO8601DateFormatter

    init(_ payloads: [Payload], formatter: ISO8601DateFormatter) {
        self.payloads = Dictionary(payloads.map { ($0.contentKey, $0) }, uniquingKeysWith: { _, latest in latest })
        self.formatter = formatter
    }

    func contains(_ payload: Payload) -> Bool {
        guard let cloud = payloads[payload.contentKey] else { return false }
        return payload.matches(cloud, formatter: formatter)
    }
}

private struct CloudAnagramPayload: CloudProgressPayload {
    var contentKey: String { date }

    let schemaVersion: Int
    let puzzleID: String
    let date: String
    let startedAt: String
    let activePlayMilliseconds: Int?
    let trayOrder: [Int]
    let placedTileIDs: [Int?]
    let placementHistory: [Int]
    let hintUsed: Bool
    let hintSource: AnagramProgress.HintSource?
    let penaltySeconds: Int
    let lockedCellIndex: Int?
    let lockedTileID: Int?
    let additionalLockedCellIndices: [Int]?
    let outcome: AnagramProgress.Outcome?
    let completedAt: String?
    let elapsedSecondsAtCompletion: Int?
    let releaseDateScore: Int
    var updatedAt: String

    init(_ progress: AnagramProgress, formatter: ISO8601DateFormatter) {
        schemaVersion = progress.schemaVersion
        puzzleID = progress.puzzleID
        date = progress.date
        startedAt = formatter.string(from: progress.startedAt)
        activePlayMilliseconds = progress.activePlayMilliseconds
        trayOrder = progress.trayOrder
        placedTileIDs = progress.placedTileIDs
        placementHistory = progress.placementHistory
        hintUsed = progress.hintUsed
        hintSource = progress.hintSource
        penaltySeconds = progress.penaltySeconds
        lockedCellIndex = progress.lockedCellIndex
        lockedTileID = progress.lockedTileID
        additionalLockedCellIndices = progress.additionalLockedCellIndices
        outcome = progress.outcome
        completedAt = progress.completedAt.map(formatter.string(from:))
        elapsedSecondsAtCompletion = progress.elapsedSecondsAtCompletion
        releaseDateScore = progress.releaseDateScore
        updatedAt = formatter.string(from: progress.updatedAt)
    }

    func progress(formatter: ISO8601DateFormatter) -> AnagramProgress? {
        let completion = completedAt.flatMap(formatter.date(from:))
        guard schemaVersion == 1, let start = formatter.date(from: startedAt),
              let update = formatter.date(from: updatedAt),
              trayOrder.sorted() == Array(0..<trayOrder.count),
              placedTileIDs.count == trayOrder.count,
              outcome == nil || completion != nil
        else { return nil }
        let progress = AnagramProgress(
            puzzleID: puzzleID, date: date, startedAt: start,
            trayOrder: trayOrder, placedTileIDs: placedTileIDs,
            placementHistory: placementHistory, hintUsed: hintUsed,
            hintSource: hintSource, penaltySeconds: penaltySeconds,
            lockedCellIndex: lockedCellIndex, lockedTileID: lockedTileID,
            outcome: outcome, completedAt: completion,
            elapsedSecondsAtCompletion: elapsedSecondsAtCompletion,
            releaseDateScore: releaseDateScore, updatedAt: update,
            additionalLockedCellIndices: additionalLockedCellIndices,
            activePlayMilliseconds: activePlayMilliseconds
        )
        return progress.hasValidArrangement ? progress : nil
    }
}

struct CloudBackwordPayload: CloudProgressPayload {
    var contentKey: String { date }

    let schemaVersion: Int
    let date: String
    let guesses: [String]
    let outcome: String
    let completedAt: String?
    var updatedAt: String

    init(_ progress: BackwordProgress, formatter: ISO8601DateFormatter) {
        schemaVersion = 1
        date = progress.date
        guesses = progress.guesses
        // Keep the payload vocabulary shared with the website. The database
        // status remains snake_case, but the user-facing payload is camelCase.
        outcome = progress.isWon ? "won" : (progress.isFailed ? "failed" : "inProgress")
        completedAt = progress.completedAt.map { formatter.string(from: $0) }
        updatedAt = formatter.string(from: progress.updatedAt)
    }

    func progress(formatter: ISO8601DateFormatter) -> BackwordProgress? {
        var progress = BackwordProgress(date: date)
        progress.guesses = guesses
        progress.completedAt = completedAt.flatMap { formatter.date(from: $0) }
        progress.wonFlag = outcome == "won"
        progress.updatedAt = formatter.date(from: updatedAt) ?? progress.completedAt ?? Date()
        return progress
    }

    var status: String {
        outcome == "won" ? "solved" : (outcome == "failed" ? "failed" : "in_progress")
    }
}

private struct CloudMidwordPayload: CloudProgressPayload {
    var contentKey: String { date }

    let schemaVersion: Int
    let date: String
    let guesses: [String]
    let outcome: String
    let revealedLetterCount: Int?
    let startedAt: String?
    let activePlayMilliseconds: Int?
    let elapsedSecondsAtCompletion: Int?
    let completedAt: String?
    let releaseDateScore: Int
    var updatedAt: String

    init(_ progress: MidwordProgress, formatter: ISO8601DateFormatter) {
        schemaVersion = 1
        date = progress.date
        guesses = progress.guesses
        outcome = progress.isWon ? "won" : (progress.isFailed ? "failed" : "inProgress")
        revealedLetterCount = progress.revealedLetterCount > 0 ? progress.revealedLetterCount : nil
        startedAt = progress.startedAt.map { formatter.string(from: $0) }
        activePlayMilliseconds = progress.activePlayMilliseconds
        elapsedSecondsAtCompletion = progress.elapsedSecondsAtCompletion
        completedAt = progress.completedAt.map { formatter.string(from: $0) }
        releaseDateScore = progress.releaseDateScore
        updatedAt = formatter.string(from: progress.updatedAt)
    }

    func progress(formatter: ISO8601DateFormatter) -> MidwordProgress? {
        func parse(_ value: String) -> Date? {
            formatter.date(from: value) ?? ISO8601DateFormatter().date(from: value)
        }
        var value = MidwordProgress(date: date)
        guard guesses.allSatisfy({ (3...6).contains($0.count) }),
              (0...6).contains(revealedLetterCount ?? 0) else { return nil }
        value.guesses = guesses
        value.revealedLetterCount = revealedLetterCount ?? 0
        value.startedAt = startedAt.flatMap { parse($0) }
        value.activePlayMilliseconds = activePlayMilliseconds
        value.elapsedSecondsAtCompletion = elapsedSecondsAtCompletion
        value.completedAt = completedAt.flatMap { parse($0) }
        value.won = outcome == "won"
        value.releaseDateScore = min(5, max(0, releaseDateScore))
        value.updatedAt = parse(updatedAt) ?? value.completedAt ?? Date()
        return value
    }

    var status: String {
        outcome == "won" ? "solved" : (outcome == "failed" ? "failed" : "in_progress")
    }
}

struct CloudCrosswordPayload: CloudProgressPayload {
    var contentKey: String { puzzleId }

    let schemaVersion: Int
    let puzzleId: String
    /// Shared web/iOS field names. Extra native fields below preserve iOS
    /// completion and hint detail without preventing web clients from reading
    /// the canonical grid record.
    let date: String
    let size: Int
    let entries: [[String?]]
    let completedClueIds: [Int]
    let hintedClueIds: [Int]?
    let hintsUsed: Int?
    let startedAt: String
    let activePlayMilliseconds: Int?
    let completedAt: String?
    let totalClues: Int?
    let isWeekly: Bool?
    let gaveUpAt: String?
    let gaveUpScore: Int?
    let gaveUpRevealedCells: [String]?
    let releaseDateScore: Int
    var updatedAt: String

    init(_ progress: UserProgress, formatter: ISO8601DateFormatter) {
        schemaVersion = 1
        puzzleId = progress.puzzleId
        date = progress.puzzleDate ?? ""
        size = progress.entries.count
        entries = progress.entries
        completedClueIds = progress.completedClueIds.sorted()
        hintedClueIds = progress.hintedClueIds.sorted()
        hintsUsed = max(progress.hintsUsed, progress.hintedClueIds.count)
        startedAt = formatter.string(from: progress.startedAt)
        activePlayMilliseconds = progress.activePlayMilliseconds
        completedAt = progress.completedAt.map { formatter.string(from: $0) }
        totalClues = progress.totalClues
        isWeekly = progress.isWeekly
        gaveUpAt = progress.gaveUpAt.map { formatter.string(from: $0) }
        gaveUpScore = progress.gaveUpScore
        gaveUpRevealedCells = progress.gaveUpRevealedCells.sorted()
        releaseDateScore = progress.releaseDateScore
        updatedAt = formatter.string(from: progress.updatedAt)
    }

    func progress(formatter: ISO8601DateFormatter) -> UserProgress? {
        guard let started = formatter.date(from: startedAt) else { return nil }
        return UserProgress(
            puzzleId: puzzleId,
            entries: entries,
            completedClueIds: Set(completedClueIds),
            hintedClueIds: Set(hintedClueIds ?? []),
            hintsUsed: max(hintsUsed ?? 0, Set(hintedClueIds ?? []).count),
            startedAt: started,
            completedAt: completedAt.flatMap { formatter.date(from: $0) },
            puzzleDate: date,
            totalClues: totalClues,
            isWeekly: isWeekly,
            gaveUpAt: gaveUpAt.flatMap { formatter.date(from: $0) },
            gaveUpScore: gaveUpScore,
            gaveUpRevealedCells: Set(gaveUpRevealedCells ?? []),
            releaseDateScore: releaseDateScore,
            updatedAt: formatter.date(from: updatedAt) ?? completedAt.flatMap { formatter.date(from: $0) } ?? started,
            activePlayMilliseconds: activePlayMilliseconds
        )
    }
}

enum CloudProgressRanking {
    static func shouldReplace(local: BackwordProgress, with remote: BackwordProgress, formatter: ISO8601DateFormatter) -> Bool {
        if remote.isWon != local.isWon { return remote.isWon }
        if remote.isComplete != local.isComplete { return remote.isComplete }
        if remote.isWon, local.isWon, remote.guesses.count != local.guesses.count {
            return remote.guesses.count < local.guesses.count
        }
        if remote.guesses.count != local.guesses.count { return remote.guesses.count > local.guesses.count }
        return remote.updatedAt > local.updatedAt
    }

    static func shouldReplace(local: UserProgress, with remote: UserProgress, formatter: ISO8601DateFormatter) -> Bool {
        let localSolved = local.isComplete && local.gaveUpAt == nil
        let remoteSolved = remote.isComplete && remote.gaveUpAt == nil
        if localSolved != remoteSolved { return remoteSolved }
        let localTerminal = local.isComplete || local.gaveUpAt != nil
        let remoteTerminal = remote.isComplete || remote.gaveUpAt != nil
        if localTerminal != remoteTerminal { return remoteTerminal }
        if local.completedClueIds.count != remote.completedClueIds.count {
            return remote.completedClueIds.count > local.completedClueIds.count
        }
        let localFilled = local.entries.flatMap { $0 }.compactMap { $0 }.count
        let remoteFilled = remote.entries.flatMap { $0 }.compactMap { $0 }.count
        if localFilled != remoteFilled { return remoteFilled > localFilled }
        return remote.updatedAt > local.updatedAt
    }

    static func preservingCrosswordMetadata(from source: UserProgress, in target: UserProgress) -> UserProgress {
        var result = preservingReleaseDateScore(from: source, in: target)
        result.hintedClueIds.formUnion(source.hintedClueIds)
        result.hintsUsed = max(source.hintsUsed, target.hintsUsed, result.hintedClueIds.count)
        if !source.isComplete && !target.isComplete {
            result.activePlayMilliseconds = [source.activePlayMilliseconds, target.activePlayMilliseconds]
                .compactMap { $0 }.max()
        } else if source.completedAt == target.completedAt,
                  (source.gaveUpAt == nil) == (target.gaveUpAt == nil),
                  target.activePlayMilliseconds == nil {
            result.activePlayMilliseconds = source.activePlayMilliseconds
        }
        return result
    }

    /// Crosswords keep their grids as whole records, while release-day points
    /// are a separate immutable historical fact. Preserve that fact before a
    /// local conflict winner is uploaded or saved.
    static func preservingReleaseDateScore(from source: UserProgress, in target: UserProgress) -> UserProgress {
        guard source.releaseDateScore > target.releaseDateScore else { return target }
        var result = target
        result.releaseDateScore = source.releaseDateScore
        return result
    }
}

private struct BackwordDateRow: Decodable {
    let date: String
}
