import SwiftUI

struct DecifrInstructionsExampleView: View {
    static let answer = "CANDLE"
    static let guess = DecifrGuess(word: "CANNED", answer: answer)

    var body: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            Text("After each guess, the tiles show how your letters match the answer.")
                .fixedSize(horizontal: false, vertical: true)
            exampleCard
        }
        .font(AppFont.body(14))
        .foregroundStyle(Color.appTextPrimary)
    }

    private var exampleCard: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionRowSpacing) {
            Text("Example answer: **\(Self.answer)**")

            DecifrBoardRow(
                word: Self.guess.word,
                feedback: Self.guess.feedback,
                sizing: LetterRowSizing(
                    count: DecifrViewModel.wordLength,
                    availableWidth: AppLayout.decifrBoardMaxWidth,
                    preferredCellSize: AppLayout.decifrInstructionCellSize,
                    spacing: AppLayout.backwordInstructionCellSpacing
                )
            )
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Example guess: \(Self.guess.word.map(String.init).joined(separator: ", "))")

            Text("**Purple:** C, A and N are in the right spots.")
            Text("**Coral:** E and D each belong in a different spot.")
            Text("**Grey:** The second N has no match. The answer only has one N, already in the right spot.")
        }
        .fixedSize(horizontal: false, vertical: true)
        .padding(AppLayout.keyboardPadding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.decifrRightPlace.opacity(0.1), in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
    }
}
