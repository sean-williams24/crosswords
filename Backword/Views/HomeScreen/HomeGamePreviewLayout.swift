import SwiftUI

/// Keeps the board trailing while giving the leading content room to grow.
struct HomeGamePreviewLayout: Layout {
    let minimumHeight: CGFloat
    let fillsProposedHeight: Bool
    let layoutDirection: LayoutDirection

    static func columnWidths(for width: CGFloat) -> (leading: CGFloat, preview: CGFloat, spacing: CGFloat) {
        let spacing = min(width, AppLayout.homeGamePreviewSpacing)
        let available = max(0, width - spacing)
        let preview = min(available * 0.42, AppLayout.homeGamePreviewMaxWidth)
        return (available - preview, preview, spacing)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? AppLayout.homeGamePreviewIdealCardWidth
        let columns = Self.columnWidths(for: width)
        let contentHeight = subviews.first?.sizeThatFits(ProposedViewSize(width: columns.leading, height: nil)).height ?? 0
        let proposedHeight = fillsProposedHeight ? proposal.height ?? 0 : 0
        return CGSize(width: width, height: max(contentHeight, minimumHeight, proposedHeight))
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard let leading = subviews.first, let preview = subviews.last else { return }
        let columns = Self.columnWidths(for: bounds.width)
        let isRTL = layoutDirection == .rightToLeft
        leading.place(at: CGPoint(x: isRTL ? bounds.minX + columns.preview + columns.spacing : bounds.minX, y: bounds.minY),
                      anchor: UnitPoint(x: 0, y: 0),
                      proposal: ProposedViewSize(width: columns.leading, height: bounds.height))
        preview.place(at: CGPoint(x: isRTL ? bounds.minX : bounds.minX + columns.leading + columns.spacing, y: bounds.minY),
                      anchor: UnitPoint(x: 0, y: 0),
                      proposal: ProposedViewSize(width: columns.preview, height: bounds.height))
    }
}
