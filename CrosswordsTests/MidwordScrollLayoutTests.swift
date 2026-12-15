import Foundation
import Testing

@Suite("Midword scrolling header")
struct MidwordScrollLayoutTests {
    private func viewSource() throws -> String {
        let root = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        return try String(contentsOf: root.appendingPathComponent("Backword/Views/Midword/MidwordView.swift"), encoding: .utf8)
    }

    @Test("The gameplay scroll includes the header before the board while controls stay outside")
    func gameplayHeaderScrolls() throws {
        let source = try viewSource()
        let gameplayStart = try #require(source.range(of: "if viewModel.showsGameplay {"))
        let introductionStart = try #require(source.range(of: "} else {", range: gameplayStart.upperBound..<source.endIndex))
        let gameplay = source[gameplayStart.upperBound..<introductionStart.lowerBound]
        let layout = gameplay.filter { !$0.isWhitespace }
        #expect(layout.contains("BottomFadingScrollView{VStack(spacing:0){puzzleHeadergameContent}}"))
        let navigation = try #require(source.range(of: "                navBar"))
        let controls = try #require(source.range(of: "                inputControls"))
        #expect(navigation.upperBound < gameplayStart.lowerBound)
        #expect(controls.lowerBound > introductionStart.upperBound)
    }

    @Test("The introduction retains the shared logo and current puzzle number above Start")
    func introductionHeader() throws {
        let source = try viewSource()
        let layout = source.filter { !$0.isWhitespace }
        #expect(layout.contains("}else{puzzleHeaderMidwordStartView("))
        let headerStart = try #require(source.range(of: "private var puzzleHeader: some View {"))
        let contentStart = try #require(source.range(of: "private var gameContent: some View {"))
        let header = source[headerStart.upperBound..<contentStart.lowerBound]
        #expect(header.contains("MidwordLogo()"))
        #expect(header.contains(#"Text("Puzzle #\(viewModel.puzzle.puzzleNumber)")"#))
        #expect(source.components(separatedBy: "MidwordLogo()").count == 2)
    }
}
