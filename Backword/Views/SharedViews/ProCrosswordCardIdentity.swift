import SwiftUI

struct ProCrosswordCardIdentity: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    var showsDimensions = true

    var body: some View {
        VStack(spacing: AnagramHomeCardLayout.identitySpacing) {
            Text("PRO\nCROSSWORD")
                .font(AppFont.clueLabel(AppLayout(sizeClass: sizeClass).isiPad ? 20 : 16))
                .foregroundStyle(AppGradient.pro)
                .tracking(3)
                .padding(.trailing, -3)
                .lineLimit(2)
                .minimumScaleFactor(0.35)
                .multilineTextAlignment(.center)
                .accessibilityLabel("Pro Crossword")
            if showsDimensions {
                Text("13×13")
                    .font(AppFont.caption())
                    .foregroundColor(.appTextSecondary)
            }
        }
    }
}
