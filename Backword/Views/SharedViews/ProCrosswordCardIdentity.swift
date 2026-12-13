import SwiftUI

struct ProCrosswordCardIdentity: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.homeCardUsesVerticalPreview) private var usesVerticalPreview
    var showsDimensions = true
    var alignment: HorizontalAlignment = .center

    var body: some View {
        VStack(alignment: alignment, spacing: AnagramHomeCardLayout.identitySpacing) {
            Text(usesVerticalPreview ? "PRO CROSSWORD" : "PRO\nCROSSWORD")
                .font(AppFont.clueLabel(AppLayout(sizeClass: sizeClass).isiPad ? 20 : 16))
                .foregroundStyle(AppGradient.pro)
                .tracking(3)
                .padding(.trailing, alignment == .center ? -3 : 0)
                .lineLimit(usesVerticalPreview ? 1 : 2)
                .minimumScaleFactor(0.35)
                .multilineTextAlignment(alignment == .center ? .center : .leading)
                .accessibilityLabel("Pro Crossword")
            if showsDimensions {
                Text("13×13")
                    .font(AppFont.caption())
                    .foregroundColor(.appTextSecondary)
            }
        }
    }
}
