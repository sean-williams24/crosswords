import Foundation
import FirebaseAnalytics
import FirebaseCore
import OSLog

struct BackwordAnalyticsEvent: Equatable {
    static let adLifecycleName = "bw_ad_lifecycle"
    static let storeLifecycleName = "bw_store_lifecycle"
    static let gameStartedName = "game_started"
    static let gameCompletedName = "game_completed"
    static let signInSucceededName = "sign_in_succeeded"
    static let proEntitlementActivatedName = "pro_entitlement_activated"
    static let resultSharedName = "result_shared"
    static let resultShareOpenedName = "result_share_opened"
    static let resultShareFinishedName = "result_share_finished"

    let name: String
    let parameters: [String: String]

    static func adLifecycle(
        action: AdAction,
        format: AdFormat,
        placement: AdService.UserDefaultsKey? = nil,
        attemptID: String? = nil,
        result: String? = nil,
        presentedAt: Date? = nil,
        secondsSincePresent: TimeInterval? = nil,
        error: Error? = nil,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        var parameters = [
            "action": action.rawValue,
            "ad_format": format.rawValue,
            "environment": environment
        ]

        if let placement {
            parameters["placement"] = placement.rawValue
        }

        if let attemptID {
            parameters["ad_attempt_id"] = attemptID
        }

        if let result {
            parameters["result"] = result
        }

        if let presentedAt {
            parameters["presented_at"] = ISO8601DateFormatter().string(from: presentedAt)
        }

        if let secondsSincePresent {
            parameters["seconds_since_present"] = String(format: "%.1f", secondsSincePresent)
        }

        if let error {
            let nsError = error as NSError
            parameters["error_domain"] = nsError.domain
            parameters["error_code"] = String(nsError.code)
        }

        return BackwordAnalyticsEvent(name: adLifecycleName, parameters: parameters)
    }

    static func storeLifecycle(
        action: StoreAction,
        productID: String? = nil,
        result: String? = nil,
        productCount: Int? = nil,
        entitlementCount: Int? = nil,
        proEntitlementCount: Int? = nil,
        unverifiedCount: Int? = nil,
        missingProductIDs: [String] = [],
        error: Error? = nil,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        var parameters = [
            "action": action.rawValue,
            "environment": environment
        ]

        if let productID {
            parameters["product_id"] = productID
        }

        if let result {
            parameters["result"] = result
        }

        if let productCount {
            parameters["product_count"] = String(productCount)
        }

        if let entitlementCount {
            parameters["entitlement_count"] = String(entitlementCount)
        }

        if let proEntitlementCount {
            parameters["pro_entitlement_count"] = String(proEntitlementCount)
        }

        if let unverifiedCount {
            parameters["unverified_count"] = String(unverifiedCount)
        }

        if !missingProductIDs.isEmpty {
            parameters["missing_product_ids"] = missingProductIDs.joined(separator: ",")
        }

        if let error {
            let nsError = error as NSError
            parameters["error_domain"] = nsError.domain
            parameters["error_code"] = String(nsError.code)
        }

        return BackwordAnalyticsEvent(name: storeLifecycleName, parameters: parameters)
    }

    static func gameStarted(
        game: Game,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(
            name: gameStartedName,
            parameters: [
                "game": game.rawValue,
                "platform": "ios",
                "environment": environment
            ]
        )
    }

    static func gameCompleted(
        game: Game,
        outcome: GameOutcome,
        mode: BackwordMode? = nil,
        releaseDay: Bool,
        score: Int,
        durationSeconds: TimeInterval?,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        var parameters = [
            "game": game.rawValue,
            "platform": "ios",
            "environment": environment,
            "outcome": outcome.rawValue,
            "release_day": releaseDay ? "yes" : "no",
            "score_band": scoreBand(score),
            "duration_band": durationBand(durationSeconds)
        ]
        if let mode {
            parameters["mode"] = mode.rawValue
        }
        return BackwordAnalyticsEvent(name: gameCompletedName, parameters: parameters)
    }

    /// A completed, user-initiated provider sign-in. This intentionally omits
    /// provider and account information so it matches the website schema.
    static func signInSucceeded() -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(name: signInSucceededName, parameters: [:])
    }

    /// A direct StoreKit purchase that has verified and granted Pro access.
    /// Restores, renewals, and account entitlement refreshes do not use this
    /// event because they are not new purchase conversions.
    static func proEntitlementActivated() -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(
            name: proEntitlementActivatedName,
            parameters: ["provider": "apple"]
        )
    }

    static func resultShared(
        game: Game,
        delivery: ShareDelivery,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(
            name: resultSharedName,
            parameters: [
                "game": game.rawValue,
                "delivery": delivery.rawValue,
                "platform": "ios",
                "environment": environment
            ]
        )
    }

    /// Tracks system-share-sheet presentation separately from a completed share
    /// so an opened sheet is never counted as a successful delivery.
    static func resultShareOpened(
        game: Game,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(
            name: resultShareOpenedName,
            parameters: [
                "game": game.rawValue,
                "platform": "ios",
                "surface": ShareSurface.nativeShareSheet.rawValue,
                "environment": environment
            ]
        )
    }

    /// `UIActivityViewController` reports whether its selected activity
    /// completed. This is an activity-extension outcome, not confirmation that
    /// a recipient received or published the result.
    static func resultShareFinished(
        game: Game,
        outcome: ShareOutcome,
        environment: String = AppEnvironment.current
    ) -> BackwordAnalyticsEvent {
        BackwordAnalyticsEvent(
            name: resultShareFinishedName,
            parameters: [
                "game": game.rawValue,
                "platform": "ios",
                "outcome": outcome.rawValue,
                "environment": environment
            ]
        )
    }

    private static func scoreBand(_ score: Int) -> String {
        switch score {
        case ...0: return "0"
        case 1...2: return "1_2"
        case 3...4: return "3_4"
        default: return "5_plus"
        }
    }

    private static func durationBand(_ duration: TimeInterval?) -> String {
        guard let duration, duration >= 0 else { return "unknown" }
        switch duration {
        case ..<60: return "under_1m"
        case ..<(5 * 60): return "1_5m"
        case ..<(15 * 60): return "5_15m"
        case ..<(30 * 60): return "15_30m"
        default: return "30m_plus"
        }
    }

    enum AdAction: String {
        case loaded
        case loadFailed = "load_failed"
        case skipped
        case unavailable
        case foregroundLoadStarted = "foreground_load_started"
        case foregroundLoadFailed = "foreground_load_failed"
        case presenterUnavailable = "presenter_unavailable"
        case presentationRequested = "presentation_requested"
        case failedToPresent = "failed_to_present"
        case willPresent = "will_present"
        case willDismiss = "will_dismiss"
        case didDismiss = "did_dismiss"
        case rewardEarned = "reward_earned"
        case completed
    }

    enum AdFormat: String {
        case interstitial
        case rewarded
        case unknown
    }

    enum StoreAction: String {
        case productsLoadRequested = "products_load_requested"
        case productsLoaded = "products_loaded"
        case productsLoadFailed = "products_load_failed"
        case purchaseRequested = "purchase_requested"
        case purchaseCompleted = "purchase_completed"
        case purchaseFailed = "purchase_failed"
        case restoreRequested = "restore_requested"
        case restoreCompleted = "restore_completed"
        case restoreFailed = "restore_failed"
        case subscriptionStatusRefreshStarted = "subscription_status_refresh_started"
        case subscriptionStatusRefreshCompleted = "subscription_status_refresh_completed"
        case transactionUpdateReceived = "transaction_update_received"
        case transactionUpdateCompleted = "transaction_update_completed"
        case transactionUpdateFailed = "transaction_update_failed"
        case debugOverrideChanged = "debug_override_changed"
        case debugEntitlementsDumped = "debug_entitlements_dumped"
    }

    enum Game: String {
        case decifr
        case backword
        case anagram
        case midword
        case dailyCrossword = "daily_crossword"
        case weeklyCrossword = "weekly_crossword"
    }

    enum GameOutcome: String {
        case won
        case failed
        case solved
        case gaveUp = "gave_up"
    }

    /// The system does not disclose the destination application. These values
    /// intentionally describe only how the result left Backword.
    enum ShareDelivery: String {
        case nativeShareSheet = "native_share_sheet"
        case clipboard

        static func forActivity(_ activity: UIActivity.ActivityType?) -> ShareDelivery {
            activity == .copyToPasteboard ? .clipboard : .nativeShareSheet
        }
    }

    enum ShareSurface: String {
        case nativeShareSheet = "native_share_sheet"
    }

    enum ShareOutcome: String {
        case completed
        case cancelled
        case failed
    }
}

final class BackwordAnalyticsService {
    static let shared = BackwordAnalyticsService()

    private lazy var startupService = AnalyticsStartupService(
        hasConfigurationFile: {
            Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil
        },
        isSDKConfigured: { FirebaseApp.app() != nil },
        configureSDK: { FirebaseApp.configure() },
        restrictAdvertisingUse: {
            // Keep gameplay data out of Firebase advertising features, even
            // after the user permits tracking for a rewarded hint ad.
            Analytics.setConsent([
                .adStorage: .denied,
                .adUserData: .denied,
                .adPersonalization: .denied
            ])
        },
        configureMeasurement: { [unowned self] in
            self.appleAdsAttributionService.configureIfPossible(
                analyticsConfigured: true,
                environment: AppEnvironment.current
            )
        },
        setAnalyticsConsent: { Analytics.setConsent([.analyticsStorage: $0 ? .granted : .denied]) },
        setCollectionEnabled: { Analytics.setAnalyticsCollectionEnabled($0) },
        resetAnalyticsData: { [unowned self] in
            Analytics.resetAnalyticsData()
            self.appleAdsAttributionService.reset()
        },
        onReady: { [unowned self] in self.reportDebugReadiness() }
    )

    private let appleAdsAttributionService = AppleAdsAttributionService(
        setDefaultEventParameters: { Analytics.setDefaultEventParameters($0) },
        setUserProperty: { Analytics.setUserProperty($0, forName: $1) }
    )

    private let logger = Logger(
        subsystem: Bundle.main.bundleIdentifier ?? "Backword",
        category: "analytics"
    )

    private init() {}

    @discardableResult
    func configureIfPossible() -> Bool {
        // This entry point runs in didFinishLaunching, even before the user has
        // made a choice. Keep collection off while registering SDK lifecycle hooks.
        startupService.prepareForLaunch()
        setAnalyticsConsent(isGranted: AnalyticsConsent.savedChoice() == .accepted)
        return startupService.isConfigured
    }

    func setAnalyticsConsent(isGranted: Bool) {
        startupService.updateConsent(isGranted: isGranted)
    }

    func log(_ event: BackwordAnalyticsEvent) {
        guard startupService.canLogEvents else { return }
        Analytics.logEvent(event.name, parameters: event.parameters)
        #if DEBUG
        logger.notice("[Analytics diagnostics] Event handed to Firebase: \(event.name, privacy: .public)")
        #endif
    }

    private func reportDebugReadiness() {
        #if DEBUG
        // Reading the instance ID can access Firebase's database. Keep it off
        // the main thread, and log only its presence, never the identifier.
        DispatchQueue.global(qos: .utility).async { [self] in
            let options = FirebaseApp.app()?.options
            let project = options?.projectID ?? "missing"
            let app = options?.googleAppID ?? "missing"
            let bundle = Bundle.main.bundleIdentifier ?? "missing"
            let hasInstanceID = Analytics.appInstanceID() != nil
            logger.notice("[Analytics diagnostics] Collection requested after acceptance. Project: \(project, privacy: .public); app: \(app, privacy: .public); bundle: \(bundle, privacy: .public); instanceIDPresent: \(hasInstanceID, privacy: .public)")
        }
        #endif
    }
}

enum AppEnvironment {
    static var current: String {
        #if DEBUG
        return "debug"
        #else
        if Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt" {
            return "testflight"
        }
        return "appstore"
        #endif
    }
}
