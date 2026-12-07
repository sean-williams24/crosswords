import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Stats Home bar")
struct StatsHomeBarTests {
    @Test("The footer fits phone and tablet sheets with a full-size touch target",
          arguments: [CGFloat(320), 390, 768], [DynamicTypeSize.xSmall, .large, .xxxLarge, .accessibility5])
    func fitsSheet(width: CGFloat, size: DynamicTypeSize) {
        let barSize = fittedSize(at: size, width: width)

        #expect(abs(barSize.width - width) < 0.5)
        #expect(barSize.height - 2 * AppLayout.statsHomeBarVerticalPadding >= AppLayout.minimumTouchTarget)

        let label = Text("BACK TO GAME")
            .font(AppFont.body())
            .lineLimit(1)
            .environment(\.dynamicTypeSize, min(size, .xxxLarge))
        let labelSize = UIHostingController(rootView: label)
            .sizeThatFits(in: CGSize(width: width, height: 10_000))
        let singleLineHeight = max(
            labelSize.height + 2 * AppLayout.statsHomeButtonVerticalPadding,
            AppLayout.minimumTouchTarget
        )

        #expect(barSize.height <= singleLineHeight + 2 * AppLayout.statsHomeBarVerticalPadding + 1)
    }

    @Test("The footer grows through XXX Large and stays the same height at accessibility sizes",
          arguments: [CGFloat(320), 768], [false, true])
    func capsGrowth(width: CGFloat, showsHome: Bool) {
        let standard = fittedSize(at: .large, width: width, showsHome: showsHome)
        let capped = fittedSize(at: .xxxLarge, width: width, showsHome: showsHome)
        let accessible = fittedSize(at: .accessibility5, width: width, showsHome: showsHome)

        #expect(standard.height < capped.height)
        #expect(abs(capped.height - accessible.height) < 0.5)
    }

    @Test("The dismiss-only stats footer fits without reserving a Home action",
          arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility5])
    func dismissOnly(size: DynamicTypeSize) {
        let measured = fittedSize(at: size, width: 320, showsHome: false)

        #expect(abs(measured.width - 320) < 0.5)
        #expect(measured.height >= AppLayout.minimumTouchTarget + 2 * AppLayout.statsHomeBarVerticalPadding)
        #expect(measured.height <= fittedSize(at: size).height + 0.5)
    }

    private func fittedSize(at size: DynamicTypeSize, width: CGFloat = 320, showsHome: Bool = true) -> CGSize {
        let goHome: (() -> Void)? = showsHome ? {} : nil
        let host = UIHostingController(rootView:
            StatsHomeBar(onBackToGame: {}, action: goHome)
                .environment(\.dynamicTypeSize, size)
        )
        return host.sizeThatFits(in: CGSize(width: width, height: 10_000))
    }
}
