import SwiftUI

struct MidwordHomeCardLogo: View {
    @ScaledMetric private var height: CGFloat
    private let fitsHomeCardArtwork: Bool

    init(height: CGFloat = AppLayout.midwordHomeCardLogoHeight, fitsHomeCardArtwork: Bool = false) {
        _height = ScaledMetric(wrappedValue: height)
        self.fitsHomeCardArtwork = fitsHomeCardArtwork
    }

    var body: some View {
        if fitsHomeCardArtwork {
            HomeGameLogoLayout(artwork: .midword, idealImageHeight: height) {
                Image("MidwordLogoLight").resizable()
            }
        } else {
            Image("MidwordLogoLight")
                .resizable()
                .scaledToFit()
                .frame(height: height)
        }
    }
}
