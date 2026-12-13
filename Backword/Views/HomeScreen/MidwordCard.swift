import SwiftUI

struct MidwordCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.colorScheme) private var systemColorScheme
    let puzzle: MidwordPuzzle?
    let progress: MidwordProgress?
    let isLoading: Bool
    let loadFailed: Bool
    var currentStreak: Int = 0
    let retry: () -> Void
    let play: () -> Void

    private var appLayout: AppLayout {
        AppLayout(sizeClass: sizeClass)
    }

    var body: some View {
        Group {
            if let puzzle {
                Button(action: play) { cardContent }
                    .buttonStyle(.plain)
                    .accessibilityLabel(accessibilitySummary(for: puzzle))
            } else {
                cardContent
            }
        }
    }

    private var cardContent: some View {
        HomeGamePreviewCard(game: .midword, minimumHeight: appLayout.cardHeight, score: score) {
            MidwordHomeCardLogo(fitsHomeCardArtwork: true)
        } issue: {
            issueLabel
        } status: {
            statusView
        } streak: {
            StreakButton(streak: currentStreak, backgroundTint: .midwordHomeCardForeground,
                         foregroundColor: .homeCardBadgeForeground(for: systemColorScheme))
        }
        .foregroundStyle(Color.midwordHomeCardForeground)
        .background {
            DailyHomeCardBackground(game: .midword)
                .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
    }

    @ViewBuilder
    private var issueLabel: some View {
        if let issueNumber = puzzle?.puzzleNumber {
            HomeCardIssueNumber(issueNumber: issueNumber, color: .midwordHomeCardForeground)
        }
    }

    @ViewBuilder
    private var statusView: some View {
        if puzzle != nil {
            statusLabel
        } else if isLoading {
            ProgressView().tint(.midwordHomeCardForeground)
        } else if loadFailed {
            Button("Try again", action: retry)
                .font(AppFont.caption().bold())
        }
    }

    private var statusLabel: some View {
        HStack(spacing: 4) {
            Image(systemName: status.icon)
                .font(.caption2)
            Text(status.label)
                .font(AppFont.clueLabel(11))
        }
        .foregroundStyle(Color.homeCardBadgeForeground(for: systemColorScheme))
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Color.midwordHomeCardForeground.opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
    }

    private var score: Int? {
        guard puzzle != nil, let progress, progress.isComplete else { return nil }
        return progress.releaseDateScore
    }

    private func accessibilitySummary(for puzzle: MidwordPuzzle) -> String {
        let points = score.map { " \($0) of 5 points." } ?? ""
        return "Midword number \(puzzle.puzzleNumber): \(puzzle.firstWord), missing word, \(puzzle.secondWord). \(status.label).\(points) Play"
    }

    private var status: PuzzleStatus {
        PuzzleStatus.midwordStatus(for: progress)
    }
}

#Preview {
    MidwordCard(
        puzzle: MidwordPuzzle(
            id: "midword-preview",
            date: "2026-10-01",
            puzzleNumber: 1,
            firstWord: "BANK",
            secondWord: "BOOK",
            answer: "NOTE",
            alternatives: []
        ),
        progress: nil,
        isLoading: false,
        loadFailed: false,
        retry: {},
        play: {}
    )
    .padding(AppLayout.screenPadding)
}
