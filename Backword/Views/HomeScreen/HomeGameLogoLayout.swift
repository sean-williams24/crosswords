import SwiftUI

/// Measures the logo up to the last visible row of pixels so the issue gap starts at the artwork.
struct HomeGameLogoLayout: Layout {
    struct Artwork {
        let size: CGSize
        let bounds: CGRect

        // Pixel bounds of the 3x artwork. Keep the original space above each mark.
        static let backword = Artwork(size: CGSize(width: 1024, height: 524),
                                      bounds: CGRect(x: 167, y: 0, width: 718, height: 401))
        static let midword = Artwork(size: CGSize(width: 375, height: 187),
                                     bounds: CGRect(x: 17, y: 0, width: 341, height: 176))
    }

    let artwork: Artwork
    let idealImageHeight: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let scale = scale(for: proposal.width ?? .infinity)
        return CGSize(width: artwork.bounds.width * scale, height: artwork.bounds.height * scale)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let scale = scale(for: bounds.width)
        subviews.first?.place(
            at: CGPoint(x: bounds.minX - artwork.bounds.minX * scale, y: bounds.minY),
            anchor: UnitPoint(x: 0, y: 0),
            proposal: ProposedViewSize(width: artwork.size.width * scale, height: artwork.size.height * scale)
        )
    }

    private func scale(for width: CGFloat) -> CGFloat {
        min(width / artwork.bounds.width, idealImageHeight / artwork.size.height)
    }
}
