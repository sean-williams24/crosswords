import CoreGraphics
import SwiftUI
import Testing
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif
@testable import Backword

@Suite("Home card identity alignment")
struct HomeGameCardLayoutTests {
    @Test("Decifr is the first Home game in both grid layouts")
    func decifrAppearsFirst() {
        #expect(HomeGamesLayout.games.first == .decifr)
        #expect(HomeGamesLayout.gamesBeforeArchiveButton.first == .decifr)
    }

    @MainActor
    @Test("Quick Crossword renders the gradient for each card appearance",
          arguments: [ColorScheme.light, .dark])
    func quickCrosswordGradient(appearance: ColorScheme) throws {
        let renderer = ImageRenderer(content: QuickCrosswordCardBackground(colorScheme: appearance)
            .frame(width: 200, height: 120))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        let colorSpace = try #require(CGColorSpace(name: CGColorSpace.sRGB))

        func rgb(x: Int, y: Int) throws -> [Int] {
            let sample = try #require(image.cropping(to: CGRect(x: x, y: y, width: 1, height: 1)))
            let context = try #require(CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: colorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(sample, in: CGRect(x: 0, y: 0, width: 1, height: 1))
            let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
            return (0..<3).map { Int(bytes[$0]) }
        }

        if appearance == .dark {
            let samples = [
                (x: 8, y: 111, expected: [121, 42, 45]),
                (x: 8, y: 8, expected: [161, 48, 51]),
                (x: 191, y: 111, expected: [164, 48, 51]),
                (x: 191, y: 8, expected: [204, 54, 57])
            ]
            for sample in samples {
                let actual = try rgb(x: sample.x, y: sample.y)
                #expect(zip(actual, sample.expected).allSatisfy { abs($0.0 - $0.1) < 8 })
            }
            return
        }

        let charcoal = try rgb(x: 10, y: 10)
        let coral = try rgb(x: 195, y: 31)
        let brick = try rgb(x: 180, y: 113)
        #expect(abs(charcoal[0] - 52) < 8 && abs(charcoal[1] - 39) < 8 && abs(charcoal[2] - 39) < 8)
        #expect(abs(coral[0] - 255) < 4 && abs(coral[1] - 75) < 4 && abs(coral[2] - 61) < 4)
        #expect(brick[0] > charcoal[0] && brick[0] < coral[0])
    }

    @Test("The final Home card has the same gap above the tab bar as between cards")
    func bottomScrollSpacing() {
        #expect(HomeGamesLayout.spacing == 20)
        #expect(HomeGamesLayout.scrollBottomPadding >= 0)
        #expect(HomeGamesLayout.scrollBottomPadding + AppLayout.homeTabBarTopPadding
                == HomeGamesLayout.spacing)
    }

    @Test("Normal game titles stay centred while header badges and footer keep the compact height",
          arguments: [CGFloat(180), 280, 600])
    func compactGameStates(width: CGFloat) {
        let states: [(identity: CGFloat, header: CGFloat, details: CGFloat, spacing: CGFloat)] = [
            (30, 0, 28, 8), // Anagram before completion.
            (AppLayout.midwordHomeCardLogoHeight, 32, 32, 8),
            (AppLayout.homeCardLogoHeight, 32, 32, 4),
            (38, 32, 32, 8) // Crossword title and footer.
        ]
        for heights in states {
            for minimumHeight: CGFloat in [128, 170] {
                let frames = HomeGameCardLayout.frames(
                    width: width, minimumHeight: minimumHeight,
                    heights: [.identity: heights.identity, .header: heights.header, .details: heights.details],
                    spacing: heights.spacing
                )
                #expect(frames.size.height == minimumHeight)
                #expect(frames.identity.midY == frames.size.height / 2)
                #expect(frames.identity.midX == width / 2)
                #expect(frames.details.maxY == minimumHeight)
                #expect(frames.identity.maxY + heights.spacing <= frames.details.minY)
                if heights.header > 0 {
                    #expect(frames.header.maxY + heights.spacing <= frames.identity.minY)
                }
            }
        }
    }

    @Test("Completed Backword grows enough for its current logo, cells, and footer")
    func completedBackword() {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 120,
            heights: [.header: 32, .identity: AppLayout.homeCardLogoHeight, .accessory: AppLayout.homeCardLetterCellSize, .details: 32],
            spacing: 4, identityPosition: .aboveFooter
        )
        #expect(frames.size.height == 128)
        #expect(frames.identity.minY == 0)
        #expect(frames.header.minY == 0)
        #expect(frames.accessory.minY == AppLayout.homeCardLogoHeight + 4)
        #expect(frames.details.maxY == 128)
        #expect(frames.accessory.maxY + 4 <= frames.details.minY)
    }

    @MainActor
    @Test("Hosted branding stays at the card centre independently of top and bottom badges")
    func hostedCenteredBrand() {
        #if canImport(UIKit)
        let brandView = UIView()
        let headerView = UIView()
        #else
        let brandView = NSView()
        let headerView = NSView()
        #endif
        let card = HomeGameCardContent(minimumHeight: 144) {
            CardRegionMarker(view: brandView).frame(width: 140, height: 38)
        } details: {
            Color.clear.frame(height: 32)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                CardRegionMarker(view: headerView).frame(width: 40, height: 16)
            } streak: {
                Color.clear.frame(width: 52, height: 32)
            }
        }
        .frame(width: 280)
        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        let (brandFrame, headerFrame) = withLaidOutHostingController(host, size: size) {
            (brandView.convert(brandView.bounds, to: host.view),
             headerView.convert(headerView.bounds, to: host.view))
        }
        let topDistance = headerFrame.minY
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutSubtreeIfNeeded()
        let brandFrame = brandView.convert(brandView.bounds, to: host)
        let headerFrame = headerView.convert(headerView.bounds, to: host)
        let topDistance = host.isFlipped ? headerFrame.minY : size.height - headerFrame.maxY
        #endif
        #expect(size.height == 144)
        #expect(abs(brandFrame.midX - size.width / 2) < 0.5)
        #expect(abs(brandFrame.midY - size.height / 2) < 0.5)
        #expect(abs(headerFrame.midX - size.width / 2) < 0.5)
        #expect(abs(topDistance - 12) < 0.5)
    }

    @MainActor
    @Test("Crossword title and dimensions centre together without increasing the compact height")
    func combinedCrosswordIdentity() {
        #if canImport(UIKit)
        let titleView = UIView()
        let dimensionsView = UIView()
        #else
        let titleView = NSView()
        let dimensionsView = NSView()
        #endif
        let card = HomeGameCardContent(minimumHeight: 144, spacing: .zero) {
            VStack(spacing: 4) {
                CardRegionMarker(view: titleView).frame(width: 140, height: 38)
                CardRegionMarker(view: dimensionsView).frame(width: 40, height: 16)
            }
        } details: {
            Color.clear.frame(height: 28)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                EmptyView()
            } streak: {
                Color.clear.frame(width: 52, height: 28)
            }
        }
        .frame(width: 280)
        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        let (titleFrame, dimensionsFrame) = withLaidOutHostingController(host, size: size) {
            (titleView.convert(titleView.bounds, to: host.view),
             dimensionsView.convert(dimensionsView.bounds, to: host.view))
        }
        let gap = dimensionsFrame.minY - titleFrame.maxY
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutSubtreeIfNeeded()
        let titleFrame = titleView.convert(titleView.bounds, to: host)
        let dimensionsFrame = dimensionsView.convert(dimensionsView.bounds, to: host)
        let gap = host.isFlipped
            ? dimensionsFrame.minY - titleFrame.maxY
            : titleFrame.minY - dimensionsFrame.maxY
        #endif
        let combinedFrame = titleFrame.union(dimensionsFrame)
        #expect(size.height == 144)
        #expect(abs(gap - 4) < 0.5)
        #expect(abs(combinedFrame.midY - size.height / 2) < 0.5)
        #expect(abs(titleFrame.midX - size.width / 2) < 0.5)
        #expect(abs(dimensionsFrame.midX - size.width / 2) < 0.5)
    }

    @Test("Accessibility text can grow the card without overlapping its footer")
    func enlargedText() {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 120,
            heights: [.header: 120, .identity: 200, .accessory: 180, .details: 180], spacing: 8
        )
        #expect(frames.header.maxY + 8 <= frames.identity.minY)
        #expect((frames.identity.minY + frames.accessory.maxY) / 2 == frames.size.height / 2)
        #expect(frames.accessory.minY == frames.identity.maxY + 8)
        #expect(frames.accessory.maxY + 8 <= frames.details.minY)
        #expect(frames.size.height > 120)
    }

    @MainActor
    @Test("Shared card content stays compact and grows when completed artwork needs space")
    func sharedContent() {
        let plain = HomeGameCardContent(minimumHeight: 144) {
            Color.clear.frame(height: AppLayout.midwordHomeCardLogoHeight)
        } details: {
            Color.clear.frame(height: 28)
        }
        let described = HomeGameCardContent(minimumHeight: 144, spacing: .zero) {
            VStack(spacing: 4) {
                Color.clear.frame(height: 38)
                Color.clear.frame(height: 16)
            }
        } details: {
            Color.clear.frame(height: 28)
        } header: {
            Color.clear.frame(height: 28)
        }
        let completed = HomeGameCardContent(minimumHeight: 144, identityPosition: .aboveFooter, spacing: 4) {
            Color.clear.frame(height: AppLayout.homeCardLogoHeight)
        } details: {
            Color.clear.frame(height: 32)
        } accessory: {
            Color.clear.frame(height: 32)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                EmptyView()
            } streak: {
                Color.clear.frame(width: 52, height: 32)
            }
        }
        for (card, expectedHeight) in [(AnyView(plain), CGFloat(144)), (AnyView(described), 144), (AnyView(completed), 152)] {
            #if canImport(UIKit)
            let host = UIHostingController(rootView: card)
            let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
            #else
            let host = NSHostingView(rootView: card.frame(width: 280))
            let size = host.fittingSize
            #endif
            #expect(size.width == 280)
            #expect(size.height == expectedHeight)
        }
    }

    @Test("Omitted SwiftUI regions do not shift the title or require array slots")
    func omittedRegions() {
        let cases: [[HomeGameCardLayout.Region: CGFloat]] = [
            [:],
            [.identity: 30],
            [.identity: 30, .details: 48],
            [.identity: 64, .accessory: 20],
            [.details: 48]
        ]
        for heights in cases {
            let frames = HomeGameCardLayout.frames(
                width: 280, minimumHeight: 120, heights: heights, spacing: 8
            )

            #expect((frames.identity.minY + frames.accessory.maxY) / 2 == frames.size.height / 2)
            #expect(frames.details.height == heights[.details, default: 0])
            #expect(frames[.identity] == frames.identity)
            #expect(frames.size.height >= 120)
        }
    }

    @MainActor
    @Test("SwiftUI can measure cards with a missing footer",
          arguments: [false, true])
    func measuresConditionalSubviews(showDetails: Bool) {
        let card = HomeGameCardLayout(minimumHeight: 120, spacing: 8) {
            Color.clear.frame(width: 280, height: 30)
                .layoutValue(key: HomeGameCardLayout.RegionKey.self, value: .identity)
            if showDetails {
                Color.clear.frame(width: 280, height: 28)
                    .layoutValue(key: HomeGameCardLayout.RegionKey.self, value: .details)
            }
        }

        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        #endif

        #expect(size.width == 280)
        #expect(size.height == 120)
    }
}

#if canImport(UIKit)
private struct CardRegionMarker: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
#else
private struct CardRegionMarker: NSViewRepresentable {
    let view: NSView
    func makeNSView(context: Context) -> NSView { view }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
#endif
