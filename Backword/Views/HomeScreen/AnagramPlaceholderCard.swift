import SwiftUI

struct AnagramPlaceholderCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass

    let isLoading: Bool
    let retry: () -> Void

    private var appLayout: AppLayout {
        AppLayout(sizeClass: sizeClass)
    }

    var body: some View {
        Group {
            if isLoading {
                content
            } else {
                Button(action: retry) { content }
                    .buttonStyle(.plain)
            }
        }
        .accessibilityLabel(isLoading ? "Loading Anagram" : "Anagram failed to load. Double tap to retry.")
    }

    private var content: some View {
        HomeGamePreviewCard(game: .anagram, minimumHeight: appLayout.cardHeight) {
            title
        } issue: {
            EmptyView()
        } score: {
            EmptyView()
        } status: {
            detail
        } streak: {
            EmptyView()
        }
        .foregroundStyle(Color.anagramOnOrange)
        .background(DailyHomeCardBackground(game: .anagram))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
    }

    private var title: some View {
        Text("ANAGRAM")
            .font(AppFont.clueLabel(appLayout.isiPad ? 28 : 24))
            .tracking(3)
            .lineLimit(1)
            .minimumScaleFactor(0.35)
    }

    private var detail: some View {
        Group {
            if isLoading {
                ProgressView()
                    .tint(.anagramOnOrange)
            } else {
                VStack(alignment: .leading, spacing: AnagramHomeCardLayout.identitySpacing) {
                    Text("Failed to load today's puzzle.")
                        .font(AppFont.caption())
                    Label("Tap to retry", systemImage: "arrow.clockwise")
                        .font(AppFont.caption().bold())
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
