import SwiftUI

/// Places the two prompt edges symmetrically around the centered answer row.
struct MidwordBoardLayout: Layout {
    private let spacing = AppLayout.midwordBoardRowSpacing

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let widestPrompt = idealPromptWidth(in: subviews)
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
            ?? max(2 * widestPrompt, subviews[1].sizeThatFits(.unspecified).width)
        let prompt = ProposedViewSize(width: min(widestPrompt, width / 2), height: nil)
        let answer = ProposedViewSize(width: width, height: nil)
        let height = subviews[0].sizeThatFits(prompt).height
            + subviews[1].sizeThatFits(answer).height
            + subviews[2].sizeThatFits(prompt).height
            + 2 * spacing
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let promptWidth = min(idealPromptWidth(in: subviews), bounds.width / 2)
        let prompt = ProposedViewSize(width: promptWidth, height: nil)
        let answer = ProposedViewSize(width: bounds.width, height: nil)
        let answerY = bounds.minY + subviews[0].sizeThatFits(prompt).height + spacing
        let secondPromptY = answerY + subviews[1].sizeThatFits(answer).height + spacing

        subviews[0].place(at: CGPoint(x: bounds.minX + promptWidth, y: bounds.minY),
                          anchor: .topTrailing, proposal: prompt)
        subviews[1].place(at: CGPoint(x: bounds.midX, y: answerY),
                          anchor: .top, proposal: answer)
        subviews[2].place(at: CGPoint(x: bounds.maxX - promptWidth, y: secondPromptY),
                          anchor: .topLeading, proposal: prompt)
    }

    private func idealPromptWidth(in subviews: Subviews) -> CGFloat {
        max(subviews[0].sizeThatFits(.unspecified).width, subviews[2].sizeThatFits(.unspecified).width)
    }
}
