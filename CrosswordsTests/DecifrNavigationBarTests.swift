import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Decifr navigation bar")
struct DecifrNavigationBarTests {
    @Test("The navigation row fills the screen width and keeps standard button height",
          arguments: [UserInterfaceSizeClass.compact, .regular], [false, true])
    func rowSize(sizeClass: UserInterfaceSizeClass, showsPuzzleActions: Bool) {
        let width: CGFloat = sizeClass == .regular ? 768 : 320
        let action: (() -> Void)? = showsPuzzleActions ? {} : nil
        let bar = DecifrNavigationBar(showStats: action, showRules: action)
            .environment(\.horizontalSizeClass, sizeClass)
        let host = UIHostingController(rootView: bar)
        let size = host.sizeThatFits(in: CGSize(width: width, height: 200))
        let expectedHeight = max(AppLayout(sizeClass: sizeClass).iconSize, AppLayout.minimumTouchTarget)

        #expect(abs(size.width - width) < 1)
        #expect(abs(size.height - expectedHeight) < 1)
    }
}
