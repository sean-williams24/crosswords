import SwiftUI

struct DecifrCompletionHeader: View {
    let completion: DecifrViewModel.Completion
    let issueNumber: Int?
    let accent: Color

    @ScaledMetric private var cellSize = AppLayout.decifrCompletionCellSize

    var body: some View {
        VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
            VStack(spacing: AppLayout.decifrCompletionCellSpacing) {
                Text(completion.title)
                    .font(AppFont.header(AppLayout.decifrCompletionTitleSize))
                    .foregroundStyle(completion.won ? accent : Color.appGaveUp)
                    .accessibilityAddTraits(.isHeader)
                if let issueNumber {
                    Text("PUZZLE #\(issueNumber)")
                        .font(AppFont.clueLabel(AppLayout.decifrCompletionIssueSize))
                        .tracking(AppLayout.decifrCompletionIssueTracking)
                        .foregroundStyle(accent)
                }
                Text(completion.summary)
                    .font(AppFont.body())
                    .foregroundStyle(Color.appTextPrimary)
            }
            answerRow
        }
        .multilineTextAlignment(.center)
    }

    private var answerRow: some View {
        let letters = Array(completion.answer)
        return FittedLetterRow(
            count: letters.count,
            preferredCellSize: cellSize,
            spacing: AppLayout.decifrCompletionCellSpacing,
            maximumScale: AppLayout.decifrWinningTileScale
        ) { index, fittedCellSize in
            if completion.won {
                DecifrWinningTile(index: index) { showsFeedback in
                    cell(letters[index], size: fittedCellSize, showsFeedback: showsFeedback)
                }
            } else {
                cell(letters[index], size: fittedCellSize, showsFeedback: false)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Answer: \(completion.answer)")
    }

    private func cell(_ letter: Character, size: CGFloat, showsFeedback: Bool) -> some View {
        BackwordLetterCell(
            letter: letter,
            isCorrect: completion.won && showsFeedback,
            isFailed: !completion.won,
            size: size,
            accentColor: accent,
            correctColor: accent
        )
    }
}
