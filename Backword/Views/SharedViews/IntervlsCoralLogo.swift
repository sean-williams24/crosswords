import SwiftUI

struct IntervlsCoralLogo: View {
    // Crop to the waveform and lettering within the 1024 × 1024 source image.
    private static let artworkBounds = CGRect(x: 164, y: 325, width: 700, height: 360)
    private static let sourceSide: CGFloat = 1024

    private static let transparencyFilter: GraphicsContext.Filter = {
        var matrix = ColorMatrix()
        // Use the red channel as coverage. Drop the near-black background and
        // keep the solid coral opaque while retaining softened edges.
        matrix.a1 = 255 / 245
        matrix.a4 = 0
        matrix.a5 = -5 / 245
        return .colorMatrix(matrix)
    }()

    var body: some View {
        Canvas { context, size in
            let scale = size.width / Self.artworkBounds.width
            context.addFilter(Self.transparencyFilter)
            context.draw(Image(AppBrand.splashLogoAsset), in: CGRect(
                x: -Self.artworkBounds.minX * scale,
                y: -Self.artworkBounds.minY * scale,
                width: Self.sourceSide * scale,
                height: Self.sourceSide * scale
            ))
        }
        .aspectRatio(Self.artworkBounds.size, contentMode: .fit)
        .accessibilityLabel(AppBrand.name)
    }
}
