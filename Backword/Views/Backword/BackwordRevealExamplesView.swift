import SwiftUI

struct BackwordRevealExamplesView: View {
    struct FreeLetterExample: Identifiable {
        let guessNumber: Int
        let newLetterIndex: Int
        let revealedIndices: Set<Int>

        var id: Int { guessNumber }
    }

    static let answer = Array("BUNDLE")
    static let freeLetterExamples = [
        FreeLetterExample(guessNumber: 3, newLetterIndex: 5, revealedIndices: [5]),
        FreeLetterExample(guessNumber: 4, newLetterIndex: 4, revealedIndices: [4, 5])
    ]

    var body: some View {
        VStack(spacing: AppLayout.backwordInstructionSectionSpacing) {
            exampleRow(
                "If the answer is BUNDLE, a guess of BANTER reveals B and N.",
                revealedIndices: [0, 2]
            )

            freeLetterSection
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
    }

    private var freeLetterSection: some View {
        VStack(spacing: AppLayout.backwordInstructionRowSpacing) {
            Text("Free letters with Hard Mode off")
                .font(AppFont.clueLabel())
                .foregroundStyle(Color.appTextPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)

            caption("If after 3 guesses only 1 correct letter has been found:")

            ForEach(Self.freeLetterExamples) { example in
                exampleRow(
                    "Wrong guess \(example.guessNumber) adds \(String(Self.answer[example.newLetterIndex])) for free.",
                    revealedIndices: example.revealedIndices,
                    areFreeLetters: true
                )
            }
        }
    }

    private func exampleRow(
        _ description: LocalizedStringKey,
        revealedIndices: Set<Int>,
        areFreeLetters: Bool = false
    ) -> some View {
        VStack(spacing: AppLayout.backwordInstructionCellSpacing) {
            caption(description)

            HStack(spacing: AppLayout.backwordInstructionCellSpacing) {
                ForEach(Self.answer.indices, id: \.self) { index in
                    let isRevealed = revealedIndices.contains(index)
                    BackwordLetterCell(
                        letter: isRevealed ? Self.answer[index] : nil,
                        size: AppLayout.backwordInstructionCellSize,
                        isBonus: isRevealed && areFreeLetters
                    )
                }
            }
            .accessibilityHidden(true)
        }
    }

    private func caption(_ description: LocalizedStringKey) -> some View {
        Text(description)
            .font(AppFont.caption())
            .foregroundStyle(Color.appTextSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
