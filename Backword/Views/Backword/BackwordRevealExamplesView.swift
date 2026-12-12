import SwiftUI

struct BackwordRevealExamplesView: View {
    enum Section: Equatable {
        case exactMatch
        case freeLetters

        var rowCaptionAlignment: TextAlignment {
            self == .freeLetters ? .center : .leading
        }

        var captionToCellSpacing: CGFloat {
            self == .exactMatch
                ? AppLayout.backwordInstructionRowSpacing
                : AppLayout.backwordFreeLetterCaptionSpacing
        }
    }

    struct FreeLetterExample: Identifiable {
        let guessNumber: Int
        let newLetterIndex: Int
        let bonusIndices: Set<Int>

        private let matchedIndices: Set<Int> = [0]

        var id: Int { guessNumber }
        var revealedIndices: Set<Int> { matchedIndices.union(bonusIndices) }
    }

    static let answer = Array("BUNDLE")
    static let freeLetterExamples = [
        FreeLetterExample(guessNumber: 3, newLetterIndex: 5, bonusIndices: [5]),
        FreeLetterExample(guessNumber: 4, newLetterIndex: 4, bonusIndices: [4, 5])
    ]

    let section: Section

    var body: some View {
        Group {
            switch section {
            case .exactMatch:
                exampleRow(
                    "For example, if the answer is BUNDLE, a guess of BANTER reveals B and N.",
                    revealedIndices: [0, 2]
                )
            case .freeLetters:
                freeLetterSection
            }
        }
        .padding(AppLayout.keyboardPadding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.appAccent.opacity(0.1), in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
    }

    private var freeLetterSection: some View {
        VStack(alignment: .leading, spacing: AppLayout.backwordFreeLetterExampleSpacing) {
            caption("For example, if after 3 guesses only 1 correct letter has been found:")

            ForEach(Self.freeLetterExamples) { example in
                exampleRow(
                    "Wrong guess \(example.guessNumber) adds \(String(Self.answer[example.newLetterIndex])) for free",
                    revealedIndices: example.revealedIndices,
                    bonusIndices: example.bonusIndices
                )
            }
        }
        .padding(.vertical, AppLayout.backwordFreeLetterExampleVerticalPadding)
    }

    private func exampleRow(
        _ description: LocalizedStringKey,
        revealedIndices: Set<Int>,
        bonusIndices: Set<Int> = []
    ) -> some View {
        VStack(spacing: section.captionToCellSpacing) {
            caption(description)
                .multilineTextAlignment(section.rowCaptionAlignment)
                .frame(
                    maxWidth: .infinity,
                    alignment: section.rowCaptionAlignment == .center ? .center : .leading
                )

            HStack(spacing: AppLayout.backwordInstructionCellSpacing) {
                ForEach(Self.answer.indices, id: \.self) { index in
                    let isRevealed = revealedIndices.contains(index)
                    let isBonus = bonusIndices.contains(index)
                    BackwordLetterCell(
                        letter: isRevealed ? Self.answer[index] : nil,
                        isCorrect: isRevealed && !isBonus,
                        size: AppLayout.backwordInstructionCellSize,
                        isBonus: isBonus
                    )
                }
            }
            .accessibilityHidden(true)
        }
    }

    private func caption(_ description: LocalizedStringKey) -> some View {
        Text(description)
            .font(AppFont.backwordInstruction)
            .foregroundStyle(Color.appTextPrimary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
