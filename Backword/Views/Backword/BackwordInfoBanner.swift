import SwiftUI

struct BackwordInfoBanner: View {
    let message: BackwordInfoMessage
    let explainerText: String
    let guessCount: Int

    var body: some View {
        HStack(spacing: 8) {
            icon

            Text(messageText)
                .font(AppFont.body(15))
                .foregroundColor(.appTextSecondary)
        }
        .padding(20)
        .background(Color.appSurface)
        .cornerRadius(AppLayout.cardCornerRadius)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .onChange(of: guessCount, initial: true) {
            if message == .bonusLetter {
                AccessibilityNotification.Announcement(messageText).post()
            }
        }
    }

    @ViewBuilder
    private var icon: some View {
        switch message {
        case .stuck:
            BackwordLightbulbIcon()
        case .giveUp:
            Image(systemName: "arrowshape.up.fill")
                .font(AppFont.body(15))
                .foregroundColor(.appTextPrimary)
                .accessibilityHidden(true)
        case .bonusLetter:
            Image(systemName: "sparkles")
                .font(AppFont.body(15))
                .foregroundColor(.solvedGold)
                .accessibilityHidden(true)
        }
    }

    private var messageText: String {
        switch message {
        case .stuck: return explainerText
        case .giveUp: return "Tap the flag to give up if you're out of ideas"
        case .bonusLetter: return "Free letter revealed"
        }
    }
}
