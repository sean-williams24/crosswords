import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Backword rules update notice layout")
struct BackwordRulesUpdateNoticeTests {
    @Test("Fills the available horizontal width")
    func fillsAvailableWidth() {
        let availableWidth: CGFloat = 320
        let host = UIHostingController(rootView: BackwordRulesUpdateNotice())

        let fittedSize = host.sizeThatFits(
            in: CGSize(width: availableWidth, height: 1_000)
        )

        #expect(abs(fittedSize.width - availableWidth) < 0.5)
    }

    @Test("Uses equal 16 point content insets")
    func usesExpectedContentPadding() {
        #expect(BackwordRulesUpdateNotice.contentPadding == 16)
    }
}

@MainActor
@Suite("Backword instructions layout")
struct BackwordInstructionsLayoutTests {
    @Test("The free-letter example appears under its rule with Hard Mode off",
          arguments: [(BackwordMode.easy, true), (.normal, false)])
    func examplesFollowTheirRules(mode: BackwordMode, showsFreeLetterExample: Bool) {
        let sections = BackwordInstructionsContentView.instructionSections(for: mode)

        #expect(sections.map(\.step) == [.connectedLetters, .freeReveals, .scoring])
        #expect(sections.map(\.example) == [.exactMatch, showsFreeLetterExample ? .freeLetters : nil, nil])
    }

    @Test("Wrong-guess captions are centered and the exact-match caption is leading-aligned")
    func exampleCaptionAlignment() {
        #expect(BackwordRevealExamplesView.Section.exactMatch.rowCaptionAlignment == .leading)
        #expect(BackwordRevealExamplesView.Section.freeLetters.rowCaptionAlignment == .center)
    }

    @Test("Backword examples have space between their captions and cells")
    func exampleCaptionSpacing() {
        #expect(BackwordRevealExamplesView.Section.exactMatch.captionToCellSpacing == 10)
        #expect(BackwordRevealExamplesView.Section.freeLetters.captionToCellSpacing == 8)
    }

    @Test("Backword rules and example captions share the 14-point body font")
    func backwordInstructionFont() {
        #expect(AppFont.backwordInstruction == AppFont.body(14))
    }

    @Test("The free-letter walkthrough fills the instruction width at the largest Dynamic Type size")
    func freeLetterWalkthroughFillsInstructionWidth() {
        let availableWidth = 320 - 2 * AppLayout.screenPadding
        let host = UIHostingController(
            rootView: BackwordRevealExamplesView(section: .freeLetters)
                .environment(\.dynamicTypeSize, .accessibility5)
        )

        let fittedSize = host.sizeThatFits(in: CGSize(width: availableWidth, height: 1_000))

        #expect(abs(fittedSize.width - availableWidth) < 0.5)
    }

    @Test("Profile gives Backword its own five-guess scoring guide")
    func profileShowsBackwordGuessScoringGuide() {
        let rule = ScoringRuleView.backword()

        #expect(rule.title == "Backword")
        #expect(rule.rows.count == 6)
        for guessCount in 1...5 {
            let row = rule.rows[guessCount - 1]
            let expectedPoints = Int.backwordScore(guessCount: guessCount)
            #expect(row.0 == "Win in \(guessCount) \(guessCount == 1 ? "guess" : "guesses")")
            #expect(row.1 == "\(expectedPoints) \(expectedPoints == 1 ? "pt" : "pts")")
        }
        #expect(rule.rows[5].0 == "Loss or missed")
        #expect(rule.rows[5].1 == "0 pts")
    }

    @Test("Backword instructions retain their own scoring heading")
    func backwordInstructionsScoringHeading() {
        #expect(ScoringRuleView.backword(title: "Scoring").title == "Scoring")
    }

    @Test("Hard mode toggle title reflects its state")
    func hardModeToggleTitleReflectsState() {
        #expect(BackwordModeToggle.title(isEnabled: false) == "Hard Mode - Off")
        #expect(BackwordModeToggle.title(isEnabled: true) == "Hard Mode - On")
    }

    @Test("Hard Mode preserves the saved easy and normal behaviours")
    func hardModeMapsToExistingModes() {
        #expect(BackwordModeToggle.isHardMode(.easy) == false)
        #expect(BackwordModeToggle.isHardMode(.normal) == true)
        #expect(BackwordModeToggle.mode(isHardMode: false) == .easy)
        #expect(BackwordModeToggle.mode(isHardMode: true) == .normal)
    }

    @Test("Fits screen width at the largest Dynamic Type size")
    func fitsScreenAtLargestDynamicTypeSize() {
        let availableWidth: CGFloat = 320
        let host = UIHostingController(
            rootView: BackwordInstructionsContentView()
                .environment(\.dynamicTypeSize, .accessibility5)
        )

        let fittedSize = host.sizeThatFits(
            in: CGSize(width: availableWidth, height: 10_000)
        )

        #expect(fittedSize.width <= availableWidth + 0.5)
    }

    @Test("Easy rules fit screen width at the largest Dynamic Type size")
    func easyRulesFitScreenAtLargestDynamicTypeSize() {
        let availableWidth: CGFloat = 320
        let host = UIHostingController(
            rootView: BackwordInstructionsContentView(mode: .constant(.easy))
                .environment(\.dynamicTypeSize, .accessibility5)
        )

        let fittedSize = host.sizeThatFits(
            in: CGSize(width: availableWidth, height: 10_000)
        )

        #expect(fittedSize.width <= availableWidth + 0.5)
    }

    @Test("Rules update fits Easy Mode at the largest Dynamic Type size")
    func rulesUpdateFitsEasyModeAtLargestDynamicTypeSize() {
        let availableWidth: CGFloat = 320
        let host = UIHostingController(
            rootView: BackwordInstructionsContentView(
                mode: .constant(.easy),
                showsRulesUpdateNotice: true
            )
            .environment(\.dynamicTypeSize, .accessibility5)
        )

        let fittedSize = host.sizeThatFits(
            in: CGSize(width: availableWidth, height: 10_000)
        )

        #expect(fittedSize.width <= availableWidth + 0.5)
    }
}
