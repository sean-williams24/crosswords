import SwiftUI
import Testing
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif
@testable import Backword

@MainActor
@Suite("Home streak badge sizing")
struct HomeStreakBadgeSizingTests {
    @Test("Streak and status capsules have matching heights as text grows",
          arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility1, .accessibility5], [1, 123])
    func matchingBadgeHeights(dynamicTypeSize: DynamicTypeSize, streak: Int) throws {
        let streakRenderer = ImageRenderer(content: StreakButton(streak: streak)
            .environment(\.dynamicTypeSize, dynamicTypeSize)
            .fixedSize())
        streakRenderer.scale = 3
        let streakImage = try #require(streakRenderer.cgImage)

        for status in [PuzzleStatus.notStarted, .inProgress, .completedOnTime] {
            let statusRenderer = ImageRenderer(content: StatusLabelView(status: status, completionColor: .appTextPrimary)
                .environment(\.dynamicTypeSize, dynamicTypeSize)
                .fixedSize())
            statusRenderer.scale = 3
            let statusImage = try #require(statusRenderer.cgImage)

            #expect(abs(streakImage.height - statusImage.height) <= 1)
        }
    }

    @Test("Streaks use the app appearance for text and flame while preserving background tints",
          arguments: [Color.appTextPrimary, .decifrOnRightPlace, .anagramOnOrange, .midwordHomeCardForeground])
    func matchingBadgeBackground(foreground: Color) {
        let status = StatusLabelView(status: .completedOnTime, completionColor: foreground)
        for scheme in [ColorScheme.light, .dark] {
            let color = Color.homeCardBadgeForeground(for: scheme)
            let streak = StreakButton(streak: 2, backgroundTint: foreground, foregroundColor: color)
            let unlock = ProOnlyBadge(foregroundColor: color)

            #expect(streak.badgeBackground == status.badgeBackground)
            #expect(streak.flameColor == color)
            #expect(streak.textColor == color)
            #expect(unlock.textColor == color)
            #expect(unlock.badgeBackground == StreakButton(streak: 1).badgeBackground)
        }
    }

    @Test("Default crossword streaks keep their original background tint")
    func defaultBadgeBackground() {
        let streak = StreakButton(streak: 1)

        #expect(streak.badgeBackground == Color.appTextPrimary.opacity(0.12))
    }
}

@MainActor
@Suite("Home game card footer")
struct HomeGameCardFooterTests {
    @Test("Unlock badge adds the compact status capsule padding", arguments: [false, true])
    func proOnlyCapsulePadding(dark: Bool) {
        let scheme: ColorScheme = dark ? .dark : .light
        let badge = ProOnlyBadge().environment(\.colorScheme, scheme)
        let content = HStack(spacing: 6) {
            Text("Unlock")
                .font(AppFont.clueLabel(10))
                .tracking(0.8)
            Image(systemName: "lock.fill")
                .font(.system(size: 10))
                .offset(y: 1)
        }
        .environment(\.colorScheme, scheme)

        #if canImport(UIKit)
        let badgeSize = UIHostingController(rootView: badge)
            .sizeThatFits(in: CGSize(width: 280, height: 100))
        let contentSize = UIHostingController(rootView: content)
            .sizeThatFits(in: CGSize(width: 280, height: 100))
        #else
        let badgeSize = NSHostingView(rootView: badge).fittingSize
        let contentSize = NSHostingView(rootView: content).fittingSize
        #endif

        #expect(abs(badgeSize.width - contentSize.width - 20) < 1)
        #expect(abs(badgeSize.height - contentSize.height - 10) < 1)
    }

    @Test("Home badge text and icons are white in Light Mode and subtle off-white in Dark Mode", arguments: [false, true])
    func homeBadgeForeground(dark: Bool) {
        let foreground = Color.homeCardBadgeForeground(for: dark ? .dark : .light)
        var components: [CGFloat] = []
        #if canImport(UIKit)
        let traits = UITraitCollection(userInterfaceStyle: dark ? .dark : .light)
        let color = UIColor(foreground).resolvedColor(with: traits)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        if color.getRed(&red, green: &green, blue: &blue, alpha: &alpha) {
            components = [red, green, blue, alpha]
        }
        #else
        let appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        appearance?.performAsCurrentDrawingAppearance {
            if let color = NSColor(foreground).usingColorSpace(.sRGB) {
                components = [color.redComponent, color.greenComponent, color.blueComponent, color.alphaComponent]
            }
        }
        #endif
        let ink: CGFloat = dark ? 239 / 255 : 1
        let expected: [CGFloat] = [ink, ink, ink, 1]
        #expect(components.count == expected.count)
        for (actual, target) in zip(components, expected) {
            #expect(abs(actual - target) < 0.0001)
        }
    }

    @Test("Anagram uses light-mode ink and dark-mode off-white while keeping its background tint", arguments: [ColorScheme.light, .dark])
    func anagramBadgeForeground(scheme: ColorScheme) {
        let foreground = Color.homeCardBadgeForeground(for: scheme, lightForeground: .anagramHomeCardForeground)
        let expected: Color = scheme == .light ? .anagramHomeCardForeground : Color(white: 239 / 255)
        #expect(foreground == expected)
        let streak = StreakButton(streak: 2, backgroundTint: .anagramHomeCardForeground, foregroundColor: foreground)
        #expect(streak.textColor == expected)
        #expect(streak.flameColor == expected)
        #expect(streak.badgeBackground == Color.anagramHomeCardForeground.opacity(0.12))
    }

    @Test("Header content stays at the top centre while streak badges stay at the top-right",
          arguments: [CGFloat(180), 350], [false, true])
    func streakPosition(width: CGFloat, showsCenter: Bool) {
        #if canImport(UIKit)
        let streakView = UIView()
        let titleView = UIView()
        #else
        let streakView = NSView()
        let titleView = NSView()
        #endif
        let header = HomeGameCardHeader(spacing: 8) {
            if showsCenter {
                FooterStatusMarker(view: titleView).frame(width: 36, height: 12)
            }
        } streak: {
            FooterStatusMarker(view: streakView).frame(width: 52, height: 32)
        }
        .frame(width: width)

        #if canImport(UIKit)
        let host = UIHostingController(rootView: header)
        let size = host.sizeThatFits(in: CGSize(width: width, height: 10_000))
        let (frame, titleFrame, topDistance) = withLaidOutHostingController(host, size: size) {
            let frame = streakView.convert(streakView.bounds, to: host.view)
            return (frame, titleView.convert(titleView.bounds, to: host.view),
                    frame.minY - host.view.bounds.minY)
        }
        #else
        let host = NSHostingView(rootView: header)
        host.frame = CGRect(origin: .zero, size: host.fittingSize)
        host.layoutSubtreeIfNeeded()
        let frame = streakView.convert(streakView.bounds, to: host)
        let titleFrame = titleView.convert(titleView.bounds, to: host)
        let topDistance = host.isFlipped
            ? frame.minY - host.bounds.minY
            : host.bounds.maxY - frame.maxY
        #endif

        #expect(abs(frame.maxX - width) < 0.5)
        if showsCenter { #expect(abs(titleFrame.midX - width / 2) < 0.5) }
        #expect(abs(topDistance) < 0.5)
    }

    @Test("Streak popovers extend inward from the leading screen margin",
          arguments: [CGFloat(120), 240], [LayoutDirection.leftToRight, .rightToLeft])
    func streakPopupStaysInsideScreen(popupWidth: CGFloat, direction: LayoutDirection) {
        #if canImport(UIKit)
        let popupView = UIView()
        #else
        let popupView = NSView()
        #endif
        let content = Color.clear.frame(width: 52, height: 24)
            .overlay(alignment: StreakButton.popupAlignment) {
                FooterStatusMarker(view: popupView).frame(width: popupWidth, height: 40)
            }
            .frame(width: 320, height: 100, alignment: .leading)
            .padding(.horizontal, 20)
            .environment(\.layoutDirection, direction)

        #if canImport(UIKit)
        let host = UIHostingController(rootView: content)
        let size = host.sizeThatFits(in: CGSize(width: 360, height: 100))
        let frame = withLaidOutHostingController(host, size: size) {
            popupView.convert(popupView.bounds, to: host.view)
        }
        #else
        let host = NSHostingView(rootView: content)
        host.frame = CGRect(origin: .zero, size: host.fittingSize)
        host.layoutSubtreeIfNeeded()
        let frame = popupView.convert(popupView.bounds, to: host)
        #endif

        #expect(frame.minX >= 19.5)
        #expect(frame.maxX <= 340.5)
        let leadingEdge = direction == .leftToRight ? frame.minX : frame.maxX
        #expect(abs(leadingEdge - (direction == .leftToRight ? 20 : 340)) < 0.5)
    }

    @Test("Home streak buttons hide zero counts and keep positive counts visible", arguments: [0, 3])
    func streakVisibility(streak: Int) {
        let button = StreakButton(streak: streak)
        #if canImport(UIKit)
        let host = UIHostingController(rootView: button)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        #else
        let host = NSHostingView(rootView: button)
        let size = host.fittingSize
        #endif
        if streak == 0 {
            #expect(size == .zero)
        } else {
            #expect(size.width > 20)
            #expect(size.height > 12)
        }
    }

    @Test("Status stays centred with side information below when narrow, with and without stats",
          arguments: [CGFloat(180), 350], [false, true])
    func statusPosition(width: CGFloat, showsStats: Bool) {
        #if canImport(UIKit)
        let statusView = UIView()
        #else
        let statusView = NSView()
        #endif
        let footer = HomeGameCardFooter(spacing: 8) {
            if showsStats { Color.clear.frame(width: 24, height: 24) }
        } status: {
            FooterStatusMarker(view: statusView)
                .frame(width: 120, height: 28)
        } issue: {
            Text("#123").frame(width: 40, height: 12)
        }
        .frame(width: width)

        #if canImport(UIKit)
        let host = UIHostingController(rootView: footer)
        let size = host.sizeThatFits(in: CGSize(width: width, height: 10_000))
        let (statusFrame, bottomDistance) = withLaidOutHostingController(host, size: size) {
            let frame = statusView.convert(statusView.bounds, to: host.view)
            return (frame, host.view.bounds.maxY - frame.maxY)
        }
        #else
        let host = NSHostingView(rootView: footer)
        let size = host.fittingSize
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutSubtreeIfNeeded()
        let statusFrame = statusView.convert(statusView.bounds, to: host)
        let bottomDistance = host.isFlipped
            ? host.bounds.maxY - statusFrame.maxY
            : statusFrame.minY - host.bounds.minY
        #endif

        #expect(abs(statusFrame.midX - width / 2) < 0.5)
        let expectedBottomDistance: CGFloat = width == 180 ? (showsStats ? 32 : 20) : 0
        #expect(abs(bottomDistance - expectedBottomDistance) < 0.5)
        #expect(statusFrame.size == CGSize(width: 120, height: 28))
        #expect(size.height == (width == 180 ? (showsStats ? 60 : 48) : 28))
    }
}

#if canImport(UIKit)
private struct FooterStatusMarker: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
#else
private struct FooterStatusMarker: NSViewRepresentable {
    let view: NSView
    func makeNSView(context: Context) -> NSView { view }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
#endif
