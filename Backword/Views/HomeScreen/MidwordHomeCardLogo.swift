import SwiftUI

struct MidwordHomeCardLogo: View {
    @ScaledMetric private var height: CGFloat

    init(height: CGFloat = AppLayout.midwordHomeCardLogoHeight) {
        _height = ScaledMetric(wrappedValue: height)
    }

    var body: some View {
        Image("MidwordLogoLight")
            .resizable()
            .scaledToFit()
            .frame(height: height)
    }
}
