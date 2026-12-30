import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Decifr board scrolling")
struct DecifrBoardLayoutTests {
    @Test("Instructions and validation messages keep the same subtitle width",
          arguments: [CGFloat(280), 353, 500], [false, true])
    func subtitleKeepsWidth(width: CGFloat, reduceMotion: Bool) {
        let messages = [
            "Find the hidden word in six guesses",
            "You’ve already tried that word",
            "Not a valid word",
            "Find the hidden word in six guesses"
        ]
        let host = UIHostingController(rootView:
            DecifrSubtitleView(text: messages[0], showsInvalidWord: false)
                .environment(\._accessibilityReduceMotion, reduceMotion)
        )

        for message in messages {
            host.rootView = DecifrSubtitleView(text: message, showsInvalidWord: message == "Not a valid word")
                .environment(\._accessibilityReduceMotion, reduceMotion)
            let size = host.sizeThatFits(in: CGSize(width: width, height: 1_000))
            #expect(abs(size.width - width) < 1)
            #expect(size.height > 0)
        }
    }

    @Test("The scroll viewport reaches the page edges and includes the introduction",
          arguments: [CGFloat(320), 393, 768], [CGFloat(240), 600])
    func viewportFillsBoard(width: CGFloat, height: CGFloat) throws {
        let size = CGSize(width: width, height: height)
        try inspectBoard(subtitle: "Find the hidden word in six guesses", size: size) { scroll, root in
            let frame = scroll.convert(scroll.bounds, to: root)
            #expect(abs(frame.minX) < 1)
            #expect(abs(frame.maxX - width) < 1)
            #expect(abs(frame.minY) < 1)
            #expect(abs(frame.height - height) < 1)
            #expect(abs(scroll.contentOffset.y + scroll.adjustedContentInset.top) < 1)
        }
    }

    @Test("A wrapping subtitle adds scrollable content rather than reducing the board viewport")
    func subtitleContributesToScrollContent() throws {
        let size = CGSize(width: 320, height: 240)
        let shortHeight = try inspectBoard(subtitle: "Find the word", size: size) { scroll, _ in
            scroll.contentSize.height
        }
        let longHeight = try inspectBoard(
            subtitle: String(repeating: "Find the hidden word in six guesses. ", count: 20), size: size
        ) { scroll, _ in
            #expect(abs(scroll.bounds.height - size.height) < 1)
            return scroll.contentSize.height
        }
        #expect(longHeight > shortHeight + 100)
    }

    private func inspectBoard<Result>(
        subtitle: String,
        size: CGSize,
        inspect: (UIScrollView, UIView) throws -> Result
    ) throws -> Result {
        let host = UIHostingController(rootView:
            GameDynamicTypeContainer {
                DecifrBoardView(
                    guesses: [], draft: "", unusedRowCount: DecifrViewModel.attemptLimit - 1,
                    boardMessage: nil, subtitle: subtitle, showsInvalidWord: false, winningGuessID: nil
                )
            }
            .environment(\._accessibilityReduceMotion, true)
        )
        return try withLaidOutHostingController(host, size: size) {
            let scroll = try #require(findScrollView(in: host.view))
            return try inspect(scroll, host.view)
        }
    }

    private func findScrollView(in view: UIView) -> UIScrollView? {
        if let scroll = view as? UIScrollView { return scroll }
        return view.subviews.lazy.compactMap { findScrollView(in: $0) }.first
    }
}
