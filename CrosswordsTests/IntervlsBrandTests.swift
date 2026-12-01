import Foundation
import SwiftUI
import Testing
@testable import Backword

@Suite("Intervls identity and upgrade compatibility")
struct IntervlsBrandTests {
    @MainActor
    @Test("The sign-in heading stays 12 points above the guest introduction",
          arguments: [DynamicTypeSize.large, .accessibility3])
    func signInIntroductionSpacing(textSize: DynamicTypeSize) {
        let width: CGFloat = 320 - 2 * AppLayout.screenPadding

        func height(of view: some View) -> CGFloat {
            let host = UIHostingController(rootView: view.environment(\.dynamicTypeSize, textSize))
            return host.sizeThatFits(in: CGSize(width: width, height: 1_000)).height
        }

        let heading = Text(AccountSheetGuestAccessPresentation.pageTitle).font(AppFont.header(18))
        let introduction = Text("Play as a guest whenever you like, or create an account to:")
            .font(AppFont.body(16))
        let spacing = height(of: AccountSignInIntroduction()) - height(of: heading) - height(of: introduction)

        #expect(abs(spacing - 12) < 1)
    }

    @MainActor
    @Test("The sign-in logo shows the coral waveform and lettering over transparency",
          arguments: [ColorScheme.light, .dark])
    func signInLogoArtwork(appearance: ColorScheme) throws {
        let renderer = ImageRenderer(content: IntervlsCoralLogo()
            .frame(width: AppLayout.brandAccountLogoWidth)
            .environment(\.colorScheme, appearance))
        renderer.scale = 2
        let image = try #require(renderer.cgImage)
        let width = image.width
        let height = image.height
        let context = try #require(CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        let data = try #require(context.data)
        let pixels = data.assumingMemoryBound(to: UInt8.self)

        #expect(pixels[3] == 0)
        #expect(pixels[(width * height - 1) * 4 + 3] == 0)
        for rows in [0..<(height / 2), (height * 4 / 5)..<height] {
            let hasCoral = rows.contains { y in
                (0..<width).contains { x in
                    let offset = (y * width + x) * 4
                    return pixels[offset] > 230 && pixels[offset + 1] < 90
                        && pixels[offset + 2] < 110 && pixels[offset + 3] > 245
                }
            }
            #expect(hasCoral)
        }
    }

    @Test("Home uses half the standard wordmark height")
    func homeLogoSizing() {
        #expect(AppLayout.brandHomeLogoHeight == 19)
        #expect(AppLayout.brandHomeLogoHeight * 2 == AppLayout.brandLogoHeight)
    }

    @Test("Home PRO clears the wordmark and slightly overhangs at scaled sizes", arguments: [1.0, 1.5, 2.0])
    func homeProPlacement(scale: Double) {
        // Check the painted edge inside the original padded 1024×524 bitmap.
        let height = Double(AppLayout.homeProLogoHeight) * scale
        let gap = Double(AppLayout.homeProLogoSpacing) * scale + 171 / 524.0 * height
        let overhang = Double(AppLayout.homeProLogoTrailingOffset) * scale - 280 / 524.0 * height

        #expect(gap >= 2 * scale)
        #expect(gap <= 3 * scale)
        #expect(overhang >= 3 * scale)
        #expect(overhang <= 4 * scale)
    }

    @Test("Paywall PRO stays below the wordmark with a small trailing overhang", arguments: [1.0, 1.09])
    func paywallProPlacement(animationScale: Double) {
        // The original 1024×524 PRO bitmap has visible bounds x: 282...744,
        // y: 171...332. Check the painted lettering, including its breathing animation.
        let height = Double(AppLayout.paywallProLogoHeight)
        let width = height * 1024 / 524
        let gap = Double(AppLayout.paywallProLogoSpacing) + height / 2
            + (171 - 262) / 524.0 * height * animationScale
        let overhang = Double(AppLayout.paywallProLogoTrailingOffset) - width / 2
            + (744 - 512) / 524.0 * height * animationScale

        #expect(gap >= 4)
        #expect(gap <= 8)
        #expect(overhang >= 4)
        #expect(overhang <= 12)
    }

    @Test("Public URLs and overall brand use Intervls")
    func publicIdentity() {
        #expect(AppBrand.name == "Intervls")
        #expect(AppBrand.proName == "Intervls Pro")
        #expect(AppBrand.website.absoluteString == "https://intervls.com")
        #expect(AppBrand.logoAsset != "BackWordLogo")
        #expect(AppBrand.shareLogoAsset != "BackWordLogoShare")
        #expect(LegalLink.all.allSatisfy { $0.url.host == AppBrand.websiteHost })
    }

    @Test("Renamed app retains both existing subscription products")
    @MainActor func subscriptionCompatibility() {
        #expect(StoreService.monthlyID == "com.backword.monthlypro")
        #expect(StoreService.annualID == "com.backword.annualpro")
    }

    @Test("Account-link conflicts display Intervls copy for either server wording", arguments: ["Backword", "Intervls"])
    func linkedPurchaseErrorBranding(serverBrand: String) {
        #expect(AccountEntitlementPresentation.linkedPurchaseErrorMessage(
            "This purchase belongs to a different \(serverBrand) account."
        ) == "This purchase belongs to a different Intervls account.")
        #expect(AccountEntitlementPresentation.linkedPurchaseErrorMessage(
            "This subscription is already linked to another \(serverBrand) account."
        ) == "This subscription is already linked to another Intervls account.")
        #expect(AccountEntitlementPresentation.linkedElsewhereExplanation.contains("Intervls account"))
    }
}
