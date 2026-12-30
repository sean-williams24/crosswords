import SwiftUI

struct BackwordGuessRow: View {
    let guess: String
    let matchingLetters: Set<Character>
    let correctlyPositionedIndices: Set<Int>
    let showFeedback: Bool
    let isWinningGuess: Bool
    let cellSize: CGFloat

    var body: some View {
        let letters = Array(guess.uppercased())
        return FittedLetterRow(
            count: letters.count,
            preferredCellSize: cellSize,
            spacing: AppLayout.backwordLetterCellSpacing
        ) { index, size in
            chipView(char: letters[index], isCorrectlyPositioned: correctlyPositionedIndices.contains(index), size: size)
        }
    }

    @ViewBuilder
    private func chipView(char: Character, isCorrectlyPositioned: Bool, size: CGFloat) -> some View {
        let isMatch = showFeedback && matchingLetters.contains(char)

        ZStack {
            RoundedRectangle(cornerRadius: 5)
                .fill(chipBackground(isMatch: isMatch))
                .overlay(
                    RoundedRectangle(cornerRadius: 5)
                        .strokeBorder(
                            chipBorder(isMatch: isMatch, isCorrectlyPositioned: isCorrectlyPositioned),
                            lineWidth: 1
                        )
                )

            Text(String(char))
                .font(AppFont.gridLetter(16))
                .foregroundColor(isWinningGuess || isCorrectlyPositioned ? .appCorrect : .appTextPrimary)
        }
        .frame(width: size, height: size)
    }

    private func chipBackground(isMatch: Bool) -> Color {
        if isWinningGuess { return .appCorrect.opacity(0.15) }
        if isMatch { return .appAccent.opacity(0.18) }
        return .appSurface
    }

    private func chipBorder(isMatch: Bool, isCorrectlyPositioned: Bool) -> Color {
        if isWinningGuess { return .appCorrect.opacity(0.6) }
        if isCorrectlyPositioned { return .appAccent.opacity(0.75) }
        if isMatch { return .appAccent.opacity(0.5) }
        return .appGridLine
    }
}
