import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Profile scoring guide")
struct ScoringRuleViewTests {
    @Test("All scoring tables are expanded on first layout",
          arguments: [DynamicTypeSize.large, .accessibility5])
    func scoringGuideIsAlwaysExpanded(dynamicTypeSize: DynamicTypeSize) {
        let width: CGFloat = 320
        func fittedSize<Content: View>(_ content: Content) -> CGSize {
            UIHostingController(rootView: content.environment(\.dynamicTypeSize, dynamicTypeSize))
                .sizeThatFits(in: CGSize(width: width, height: 10_000))
        }

        let tablesHeight = fittedSize(ScoringRuleView.crossword()).height
            + fittedSize(ScoringRuleView.backword()).height
            + fittedSize(ScoringRuleView.anagram()).height
        let guideSize = fittedSize(RatingScoringGuideView())

        #expect(tablesHeight > 0)
        #expect(guideSize.height > tablesHeight)
        #expect(guideSize.width <= width + 0.5)
    }

    @Test("Crossword hints count down to each one-point deduction")
    func crosswordHintCountdown() {
        let messages = [
            "This hint and the next one are free. The third costs 1 point.",
            "This hint is free. The next one costs 1 point.",
            "This hint costs 1 point."
        ]
        for used in 0..<9 {
            #expect(GameViewModel.hintConfirmationMessage(hintsUsed: used) == messages[used % 3])
        }
    }

    @Test("Zero-point scores use the primary text colour")
    func zeroPointsColor() {
        #expect(ScoringRuleView.pointsColor("0 pts") == .appTextPrimary)
        #expect(ScoringRuleView.pointsColor("1 pt") == .appAccent)
        #expect(ScoringRuleView.pointsColor("5 pts") == .appAccent)
    }

    @Test("Scoring guides accept a text heading without an icon")
    func textHeading() {
        let guide = ScoringRuleView(title: "Scoring", rows: [("Solved", "5 pts")])

        #expect(guide.title == "Scoring")
        #expect(guide.rows.count == 1)
        #expect(guide.rows[0].0 == "Solved")
        #expect(guide.rows[0].1 == "5 pts")
    }

    @Test("Anagram explanation matches the web scoring guide")
    func anagramExplanation() {
        let guide = ScoringRuleView.anagram()

        #expect(guide.title == "Anagram & Midword")
        #expect(guide.rows.map(\.0) == [
            "Under 30 seconds",
            "Under 60 seconds",
            "Under 120 seconds",
            "Under 180 seconds",
            "180 seconds or more",
            "Give up or missed",
        ])
        #expect(guide.rows.map(\.1) == ["5 pts", "4 pts", "3 pts", "2 pts", "1 pt", "0 pts"])
    }

    @Test("Anagram points agree with gameplay at each time boundary",
          arguments: [(0, 0), (29, 0), (30, 1), (59, 1), (60, 2),
                      (119, 2), (120, 3), (179, 3), (180, 4), (300, 4)])
    func anagramScoringBoundaries(seconds: Int, rowIndex: Int) {
        let points = AnagramProgress.points(for: seconds)
        let suffix = points == 1 ? "pt" : "pts"
        #expect(ScoringRuleView.anagram().rows[rowIndex].1 == "\(points) \(suffix)")
    }
}
