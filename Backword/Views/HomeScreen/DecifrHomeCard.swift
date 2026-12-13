import SwiftUI

struct DecifrHomeCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.colorScheme) private var systemColorScheme
    let status: String
    let streak: Int
    var issueNumber: Int? = nil
    var score: Int? = nil
    let onOpen: () -> Void

    var body: some View {
        HomeGamePreviewCard(game: .decifr, minimumHeight: AppLayout(sizeClass: sizeClass).cardHeight, score: score) {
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
        } status: {
            statusLabel
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } streak: {
            StreakButton(streak: streak, backgroundTint: .decifrOnRightPlace,
                         foregroundColor: .homeCardBadgeForeground(for: systemColorScheme))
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

    @ViewBuilder
    private var statusLabel: some View {
        if status == PuzzleStatus.completedOnTime.label {
            StatusLabelView(
                status: .completedOnTime,
                completionColor: .decifrOnRightPlace,
                foregroundOverride: .homeCardBadgeForeground(for: systemColorScheme)
            )
        } else {
            Text(status)
                .font(AppFont.clueLabel(11))
                .foregroundStyle(Color.homeCardBadgeForeground(for: systemColorScheme))
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .background(Color.decifrOnRightPlace.opacity(0.12), in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
    }

    private var accessibilitySummary: String {
        let issue = issueNumber.map(HomeCardIssueNumberContent.accessibilityLabel(for:))
        let points = score.map { "\($0) of 5 points" }
        return ["Decifr", issue, status, points].compactMap { $0 }.joined(separator: ", ")
    }
}
