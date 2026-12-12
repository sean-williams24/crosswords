import SwiftUI

struct DecifrHomeCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    let status: String
    let streak: Int
    var issueNumber: Int? = nil
    var score: Int? = nil
    let onOpen: () -> Void

    var body: some View {
        HomeGamePreviewCard(game: .decifr, minimumHeight: AppLayout(sizeClass: sizeClass).cardHeight) {
            Text("DECIFR")
                .font(AppFont.clueLabel(24))
                .tracking(3)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } issue: {
            if let issueNumber {
                HomeCardIssueNumber(issueNumber: issueNumber, color: .decifrOnRightPlace)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        } score: {
            if let score {
                HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                    Text("\(score)").font(AppFont.header(24))
                    Text("/ 5").font(AppFont.header(12)).opacity(0.7)
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
        } status: {
            Text(status)
                .font(AppFont.clueLabel(11))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color.decifrOnRightPlace.opacity(0.12), in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } streak: {
            StreakButton(streak: streak, backgroundStyle: .tinted,
                         textColor: .decifrOnRightPlace, flameColor: .decifrOnRightPlace)
        }
        .foregroundStyle(Color.decifrOnRightPlace)
        .background {
            Button(action: onOpen) {
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius).fill(Color.decifrRightPlace)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(accessibilitySummary)
        }
    }

    private var accessibilitySummary: String {
        let issue = issueNumber.map(HomeCardIssueNumberContent.accessibilityLabel(for:))
        let points = score.map { "\($0) of 5 points" }
        return ["Decifr", issue, status, points].compactMap { $0 }.joined(separator: ", ")
    }
}
