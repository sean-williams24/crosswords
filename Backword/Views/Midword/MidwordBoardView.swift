import SwiftUI

struct MidwordBoardView: View {
    let puzzle: MidwordPuzzle
    let input: String
    let progress: MidwordProgress
    var guessAnimation: Namespace.ID? = nil

    @ScaledMetric private var cellSize = AppLayout.midwordInputCellSize

    var body: some View {
        VStack(spacing: 18) {
            prompt(puzzle.firstWord)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            guessCells
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(accessibilitySummary)
            prompt(puzzle.secondWord)
                .multilineTextAlignment(.trailing)
                .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .frame(maxWidth: .infinity)
    }

    private var accessibilitySummary: String {
        if progress.isComplete { return "Middle word, \(puzzle.answer)" }
        let count = progress.revealedLetterCount
        let entered = "Middle word, \(input.count) of \(puzzle.answer.count) letters filled"
        guard count > 0 else { return entered }
        let prefix = input.prefix(count).map(String.init).joined(separator: ", ")
        return "\(entered). Locked letters \(prefix)"
    }

    private var guessCells: some View {
        FittedLetterRow(
            count: puzzle.answer.count,
            preferredCellSize: cellSize,
            spacing: AppLayout.midwordInputCellSpacing
        ) { index, fittedCellSize in
            let letters = Array(progress.isComplete ? puzzle.answer : input)
            let locked = !progress.isComplete && index < progress.revealedLetterCount && index < letters.count
            BackwordLetterCell(
                letter: progress.isComplete || locked ? letters[index] : nil,
                inputLetter: nil,
                isCursor: !progress.isComplete && index == letters.count,
                isCorrect: progress.isWon || locked,
                isFailed: progress.isFailed,
                size: fittedCellSize,
                accentColor: .midwordAccent,
                surfaceColor: .midwordBackground,
                textColor: progress.isFailed ? .appGaveUp : .midwordText,
                correctColor: .midwordAccent,
                inactiveBorderColor: .midwordInactiveCellBorder
            )
            .overlay {
                if !progress.isComplete && !locked && index < letters.count {
                    MidwordAnimatedGuessCell(
                        letter: letters[index], size: fittedCellSize,
                        guessIndex: progress.guesses.count, letterIndex: index,
                        namespace: guessAnimation
                    )
                }
            }
        }
    }

    private func prompt(_ word: String) -> some View {
        Text(word)
            .font(AppFont.clueLabel(26))
            .foregroundColor(.midwordText)
            .minimumScaleFactor(0.7)
            .lineLimit(2)
            .accessibilityAddTraits(.isStaticText)
    }
}

#Preview {
    let puzzle = MidwordPuzzle(
        id: "midword-preview",
        date: "2026-10-01",
        puzzleNumber: 1,
        firstWord: "BANK",
        secondWord: "BOOK",
        answer: "NOTE",
        alternatives: []
    )
    var progress = MidwordProgress(date: puzzle.date)
    MidwordBoardView(puzzle: puzzle, input: "", progress: progress)
        .padding(.horizontal)
        .background(Color.gray)
}
