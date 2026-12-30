import Foundation
import Testing

@Suite("Decifr instructions")
struct DecifrInstructionsTests {
    @Test("Misplaced letters use Living Coral across iOS and web")
    func livingCoralFeedback() throws {
        let root = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        let theme = try String(contentsOf: root.appendingPathComponent("Backword/Theme/AppTheme.swift"), encoding: .utf8)
        #expect(theme.contains("static let decifrElsewhere = Color(red: 255 / 255, green: 111 / 255, blue: 97 / 255)"))
        #expect(theme.contains("case .elsewhere: .decifrElsewhere"))
        let styles = try String(contentsOf: root.appendingPathComponent("web/src/features/sixLetter/sixLetter.css"), encoding: .utf8)
        #expect(styles.contains("--six-letter-elsewhere: #ff6f61;"))
    }

    @Test("The purple explanation includes all three correctly placed letters")
    func purpleExplanationIncludesCAN() throws {
        let exampleSource = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Backword/Views/Decifr/DecifrInstructionsExampleView.swift")
        let source = try String(contentsOf: exampleSource, encoding: .utf8)

        #expect(source.contains("**Purple:** C, A and N are in the right spots."))
    }

    @Test("The opening instruction has no ABC symbol")
    func subtitleHasNoABCSymbol() throws {
        let viewSource = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Backword/Views/Decifr/DecifrInstructionsView.swift")
        let source = try String(contentsOf: viewSource, encoding: .utf8)

        #expect(source.contains("Enter a valid six-letter word and tap Submit."))
        #expect(!source.contains("textformat.abc"))
    }
}
