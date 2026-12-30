import SwiftUI

struct DecifrSubtitleView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let text: String
    let showsInvalidWord: Bool

    var body: some View {
        ZStack {
            Text(text)
                .font(AppFont.body())
                .foregroundStyle(Color.appTextPrimary.opacity(showsInvalidWord ? 1 : 0.75))
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .id(text)
                .transition(.opacity)
        }
        .frame(maxWidth: .infinity)
        .animation(reduceMotion ? nil : .easeInOut(duration: 0.25), value: text)
    }
}
