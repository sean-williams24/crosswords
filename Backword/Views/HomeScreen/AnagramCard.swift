import SwiftUI

struct AnagramCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.colorScheme) private var systemColorScheme

    let puzzle: AnagramPuzzle
    let summary: AnagramHomeCardSummary
    let open: () -> Void

    private var appLayout: AppLayout {
        AppLayout(sizeClass: sizeClass)
    }

    var body: some View {
        HomeGamePreviewCard(game: .anagram, minimumHeight: appLayout.cardHeight, score: summary.score) {
            identityView
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } issue: {
            issueLabel
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } status: {
            statusLabel
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        } streak: {
            streakButton
        }
        .foregroundStyle(Color.anagramHomeCardForeground)
        .background {
            Button(action: open) {
                DailyHomeCardBackground(game: .anagram)
                    .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
                    .contentShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(accessibilitySummary)
        }
    }

    private var identityView: some View {
        Text("ANAGRAM")
            .font(AppFont.clueLabel(appLayout.isiPad ? 28 : 24))
            .foregroundStyle(Color.anagramHomeCardTitle)
            .tracking(3)
            .lineLimit(1)
            .minimumScaleFactor(0.35)
    }

    private var issueLabel: some View {
        HomeCardIssueNumber(issueNumber: puzzle.puzzleNumber, color: .anagramHomeCardForeground)
    }

    private var statusLabel: some View {
        HStack(spacing: 4) {
            Image(systemName: statusIcon)
                .font(.caption2)
            Text(statusText)
                .font(AppFont.clueLabel(11))
        }
        .foregroundStyle(badgeForeground)
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Color.anagramHomeCardForeground.opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
    }

    var streakButton: StreakButton {
        StreakButton(
            streak: summary.streak,
            backgroundTint: .anagramHomeCardForeground,
            foregroundColor: badgeForeground
        )
    }

    private var badgeForeground: Color {
        .homeCardBadgeForeground(for: systemColorScheme, lightForeground: .anagramHomeCardForeground)
    }

    private var statusText: String {
        switch summary.status {
        case .new: "New"
        case .inProgress: "In Progress"
        case .solved: "Solved"
        case .finished: "Finished"
        case .gaveUp: "Gave up"
        }
    }

    private var statusIcon: String {
        switch summary.status {
        case .new: "circle"
        case .inProgress: "pencil.circle"
        case .solved, .finished: "checkmark.circle.fill"
        case .gaveUp: "xmark.circle.fill"
        }
    }

    private var accessibilitySummary: String {
        let points = summary.score.map { ", \($0) of 5 points" } ?? ""
        return "Anagram issue \(puzzle.puzzleNumber), \(statusText)\(points). Double tap to open."
    }
}

enum AnagramHomeCardLayout {
    static let horizontalPadding: CGFloat = 18
    static let verticalPadding: CGFloat = 12
    static let identitySpacing: CGFloat = 4
    static let contentSpacing: CGFloat = 8
    static let statsSpacing: CGFloat = 8
}
