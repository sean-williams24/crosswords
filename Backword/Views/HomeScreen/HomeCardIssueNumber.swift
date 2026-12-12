import CoreText
import SwiftUI

enum HomeCardIssueNumberLayout {
    static let horizontalInset: CGFloat = 14
    static let topInset: CGFloat = 10
}

struct HomeCardIssueNumber: View {
    let issueNumber: Int
    var color: Color = .appTextPrimary

    var body: some View {
        HomeCardIssueNumberLabel(issueNumber: issueNumber, color: color)
            .dynamicTypeSize(.xSmall ... .xLarge)
    }
}

private struct HomeCardIssueNumberLabel: View {
    @ScaledMetric(relativeTo: .caption) private var fontSize = AppLayout.homeCardIssueNumberFontSize
    let issueNumber: Int
    let color: Color

    var body: some View {
        HomeGameHeadingTextLayout(edge: .issue(glyphHeight: glyphHeight)) {
            Text(text)
                .font(AppFont.clueLabel(AppLayout.homeCardIssueNumberFontSize))
                .foregroundColor(color.opacity(0.58))
                .fixedSize(horizontal: true, vertical: false)
                .accessibilityLabel(HomeCardIssueNumberContent.accessibilityLabel(for: issueNumber))
        }
    }

    private var text: String {
        HomeCardIssueNumberContent.label(for: issueNumber)
    }

    private var glyphHeight: CGFloat {
        let font = CTFontCreateWithName(AppFont.clueLabelFontName as CFString, fontSize, nil)
        let label = NSAttributedString(string: text, attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
        let line = CTLineCreateWithAttributedString(label)
        return CTLineGetBoundsWithOptions(line, .useGlyphPathBounds).maxY
    }
}

enum HomeCardIssueNumberContent {
    static func label(for issueNumber: Int) -> String {
        "#\(issueNumber)"
    }

    static func accessibilityLabel(for issueNumber: Int) -> String {
        "Issue #\(issueNumber)"
    }
}
