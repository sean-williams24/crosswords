import Foundation
import Testing

@Suite("Backword instruction presentation")
struct BackwordInstructionsTests {
    private func source(_ name: String) throws -> String {
        let root = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        return try String(contentsOf: root.appendingPathComponent("Backword/Views/Backword/\(name).swift"), encoding: .utf8)
    }

    @Test("Rules use the Decifr section hierarchy and Backword scoring")
    func sectionHierarchy() throws {
        let content = try source("BackwordInstructionsContentView")
        #expect(content.contains("AppLayout.gameInstructionSectionSpacing"))
        #expect(content.contains("AppLayout.gameInstructionItemSpacing"))
        #expect(content.contains("Lock in the letters"))
        #expect(content.contains("Bonus letters"))
        #expect(content.contains("ScoringRuleView.backword().rows"))
        #expect(content.contains("Solves add points to your rolling 14-day rating."))
        #expect(content.contains("BackwordModeToggle(mode: $mode)"))
        #expect(!content.contains("appTextSecondary"))
    }

    @Test("Misplaced-letter explanation follows the locked-letter rule before its example")
    func misplacedLetterExplanation() throws {
        let content = try source("BackwordInstructionsContentView")
        let rule = try #require(content.range(of: "Text(section.step.text(for: mode))"))
        let explanation = try #require(content.range(of: "Letters in the wrong position aren’t highlighted, even if they’re in the answer."))
        let example = try #require(content.range(of: "if let example = section.example"))
        #expect(rule.upperBound < explanation.lowerBound)
        #expect(explanation.upperBound < example.lowerBound)
    }

    @Test("Example cards use semantic colours and keep the bonus walkthrough")
    func exampleCards() throws {
        let content = try source("BackwordRevealExamplesView")
        #expect(content.contains("Color.appAccent.opacity(0.1)"))
        #expect(content.contains("AppLayout.cardCornerRadius"))
        #expect(content.contains("Color.appTextPrimary"))
        #expect(content.contains("FreeLetterExample(guessNumber: 3, newLetterIndex: 5, bonusIndices: [5])"))
        #expect(content.contains("FreeLetterExample(guessNumber: 4, newLetterIndex: 4, bonusIndices: [4, 5])"))
    }
}
