//
//  BackwordLogo.swift

import SwiftUI

struct BackwordLogo: View {
    @Environment(\.colorScheme) private var colorScheme
    @ScaledMetric var frame: CGFloat = 38
    var forceDark: Bool = false
    var fitsHomeCardArtwork = false

    var body: some View {
        if fitsHomeCardArtwork {
            HomeGameLogoLayout(artwork: .backword, idealImageHeight: frame) {
                Image(logoName).resizable()
            }
        } else {
            Image(logoName)
                .resizable()
                .scaledToFit()
                .frame(height: frame)
        }
    }

    private var logoName: String {
        guard !forceDark else {
            return "BackWordLogo"
        }
        return colorScheme == .light ? "BackWordLogo - Light" : "BackWordLogo"
    }
}
