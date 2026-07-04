import Foundation
import Testing
@testable import Backword

@Suite("Ad consent startup")
struct AdConsentServiceTests {
    @Test("Ad startup stops when consent preparation cannot request ads")
    @MainActor
    func adStartupStopsWhenConsentPreparationFails() async {
        let consentService = FakeAdConsentService(canRequestAdsAfterPrepare: false)
        let adService = AdService(adConsentService: consentService)

        let canRequestAds = await adService.prepareAdsIfNeeded()

        #expect(!canRequestAds)
        #expect(consentService.prepareCallCount == 1)
        #expect(adService.adStartupDidComplete)
        #expect(!adService.isPresentingFullScreenAd)
    }

    @Test("Silent ad warmup stops before presenting consent when ads cannot be requested")
    @MainActor
    func silentAdWarmupStopsBeforePresentingConsentWhenAdsCannotBeRequested() async {
        let consentService = FakeAdConsentService(canRequestAdsAfterStatusUpdate: false)
        let adService = AdService(adConsentService: consentService)

        let canRequestAds = await adService.warmUpAdsIfConsentAllows()

        #expect(!canRequestAds)
        #expect(consentService.statusUpdateCallCount == 1)
        #expect(consentService.prepareCallCount == 0)
        #expect(adService.adStartupDidComplete)
        #expect(!adService.isPresentingFullScreenAd)
    }

    @Test("Interstitial gate continues after consent startup is not ready")
    @MainActor
    func interstitialGateContinuesAfterConsentStartupIsNotReady() async {
        let consentService = FakeAdConsentService(canRequestAdsAfterPrepare: false)
        let adService = AdService(adConsentService: consentService)

        let didContinue = await withCheckedContinuation { continuation in
            adService.showInterstitialOnce(for: .dailyPuzzleOpen) {
                continuation.resume(returning: true)
            }
        }

        #expect(didContinue)
        #expect(consentService.prepareCallCount == 1)
    }

    @Test("Interstitial gate waits for consent startup before continuing")
    @MainActor
    func interstitialGateWaitsForConsentStartupBeforeContinuing() async {
        let consentService = FakeAdConsentService(canRequestAdsAfterPrepare: false)
        let adService = AdService(adConsentService: consentService)
        var didContinue = false

        adService.showInterstitialOnce(for: .dailyPuzzleOpen) {
            didContinue = true
        }

        #expect(!didContinue)
    }

    @Test("Info plist includes ATT and SKAdNetwork privacy configuration")
    func infoPlistIncludesAdPrivacyConfiguration() {
        let info = Bundle.main.infoDictionary ?? [:]

        #expect((info["NSUserTrackingUsageDescription"] as? String)?.isEmpty == false)

        let skAdNetworkItems = info["SKAdNetworkItems"] as? [[String: String]]
        let identifiers = skAdNetworkItems?.compactMap { $0["SKAdNetworkIdentifier"] } ?? []

        #expect(identifiers.contains("cstr6suwn9.skadnetwork"))
        #expect(identifiers.count >= 50)
    }
}

@MainActor
private final class FakeAdConsentService: AdConsentPreparing {
    private let canRequestAdsAfterStatusUpdate: Bool
    private let canRequestAdsAfterPrepare: Bool
    private(set) var statusUpdateCallCount = 0
    private(set) var prepareCallCount = 0

    init(
        canRequestAdsAfterStatusUpdate: Bool = false,
        canRequestAdsAfterPrepare: Bool = false
    ) {
        self.canRequestAdsAfterStatusUpdate = canRequestAdsAfterStatusUpdate
        self.canRequestAdsAfterPrepare = canRequestAdsAfterPrepare
    }

    func canRequestAdsAfterStatusUpdate() async -> Bool {
        statusUpdateCallCount += 1
        return canRequestAdsAfterStatusUpdate
    }

    func prepareForAds() async -> Bool {
        prepareCallCount += 1
        return canRequestAdsAfterPrepare
    }
}
