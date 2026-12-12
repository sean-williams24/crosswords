import SwiftUI

struct HomeGameCardHeading<Title: View, Issue: View>: View {
    let alignment: HorizontalAlignment
    let usesLogo: Bool
    @ViewBuilder var title: () -> Title
    @ViewBuilder var issue: () -> Issue

    var body: some View {
        VStack(alignment: alignment, spacing: AppLayout.homeGameTitleIssueSpacing) {
            if usesLogo {
                title()
            } else {
                HomeGameHeadingTextLayout(edge: .title) {
                    title()
                }
            }
            issue()
        }
    }
}

/// Removes the line-box space facing the title–issue gap.
struct HomeGameHeadingTextLayout: Layout {
    enum Edge {
        case title
        case issue(glyphHeight: CGFloat)
    }

    let edge: Edge

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let text = subviews.first else { return .zero }
        let dimensions = text.dimensions(in: ProposedViewSize(width: proposal.width, height: nil))
        switch edge {
        case .title:
            // All Home titles use uppercase letters. For a wrapped title, use its last line.
            return CGSize(width: dimensions.width, height: dimensions[.lastTextBaseline])
        case .issue(let glyphHeight):
            return CGSize(width: dimensions.width, height: dimensions.height - issueTopInset(dimensions, glyphHeight))
        }
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let text = subviews.first else { return }
        let textProposal = ProposedViewSize(width: proposal.width, height: nil)
        let topInset: CGFloat
        switch edge {
        case .title:
            topInset = 0
        case .issue(let glyphHeight):
            topInset = issueTopInset(text.dimensions(in: textProposal), glyphHeight)
        }
        text.place(at: CGPoint(x: bounds.minX, y: bounds.minY - topInset), anchor: .topLeading, proposal: textProposal)
    }

    private func issueTopInset(_ dimensions: ViewDimensions, _ glyphHeight: CGFloat) -> CGFloat {
        max(0, dimensions[.firstTextBaseline] - glyphHeight)
    }
}
