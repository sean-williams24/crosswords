import Foundation
import Testing

@Suite("Decifr instructions")
struct DecifrInstructionsTests {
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
