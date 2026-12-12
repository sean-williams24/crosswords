import SwiftUI

struct DecifrBoardView: View {
    private enum ScrollTarget { case top, latest }
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let guesses: [DecifrGuess]
    let draft: String?
    let unusedRowCount: Int
    let boardMessage: String?
    let invalidWordMessage: String?
    let winningGuessID: String?

    var body: some View {
        GeometryReader { geometry in
            let sizing = LetterRowSizing(
                count: DecifrViewModel.wordLength,
                availableWidth: geometry.size.width - 2 * AppLayout.screenPadding,
                preferredCellSize: AppLayout.decifrPreferredCellSize,
                spacing: AppLayout.backwordLetterCellSpacing
            )

            VStack(spacing: sizing.spacing) {
                introduction
                    .frame(maxWidth: AppLayout.decifrBoardMaxWidth)
                    .padding(.horizontal, AppLayout.screenPadding)
                    .padding(.top, AppLayout.screenPadding)
                scrollableBoard(sizing: sizing)
            }
        }
    }

    private func scrollableBoard(sizing: LetterRowSizing) -> some View {
        ScrollViewReader { proxy in
            BottomFadingScrollView {
                VStack(spacing: sizing.spacing) {
                    attempts
                        .padding(.vertical, AppLayout.backwordLetterCellSpacing)
                        .id(ScrollTarget.top)
                    ForEach(guesses) { guess in
                        DecifrBoardRow(
                            word: guess.word,
                            feedback: guess.feedback,
                            sizing: sizing,
                            flipsWinningTiles: guess.id == winningGuessID
                        )
                    }
                    if let draft {
                        DecifrBoardRow(word: draft, sizing: sizing, revealsCells: !guesses.isEmpty)
                            .id(guesses.count)
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel(draft.isEmpty ? "Current guess, empty" : "Current guess, \(draft.map(String.init).joined(separator: ", "))")
                    }
                    if let boardMessage {
                        Text(boardMessage)
                            .font(AppFont.caption())
                            .multilineTextAlignment(.center)
                    }
                    unusedRows(sizing: sizing)
                }
                .frame(maxWidth: AppLayout.decifrBoardMaxWidth)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, AppLayout.screenPadding)
            }
            .onChange(of: guesses.count, initial: true) { _, count in
                if count == 0 {
                    proxy.scrollTo(ScrollTarget.top, anchor: .top)
                } else {
                    proxy.scrollTo(ScrollTarget.latest, anchor: .bottom)
                }
            }
            .onChange(of: draft?.count == DecifrViewModel.wordLength) { _, isFull in
                if isFull { proxy.scrollTo(ScrollTarget.latest, anchor: .bottom) }
            }
            .onChange(of: boardMessage) { _, message in
                if message != nil { proxy.scrollTo(ScrollTarget.latest, anchor: .bottom) }
            }
        }
    }

    private func unusedRows(sizing: LetterRowSizing) -> some View {
        ZStack(alignment: .top) {
            VStack(spacing: sizing.spacing) {
                ForEach(0..<unusedRowCount, id: \.self) { _ in
                    DecifrBoardRow(word: nil, sizing: sizing)
                }
            }
            .accessibilityHidden(true)

            // Leave room below the current guess for the scroll view's fade.
            Color.clear.frame(height: AppLayout.gameScrollFadeHeight).id(ScrollTarget.latest)
        }
    }

    private var introduction: some View {
        VStack(spacing: AppLayout.backwordLetterCellSpacing) {
            Text("Decifr")
                .font(AppFont.header())
                .accessibilityAddTraits(.isHeader)
            Text(invalidWordMessage ?? "Find the hidden word in six guesses")
                .font(AppFont.body())
                .foregroundStyle(Color.appTextPrimary.opacity(invalidWordMessage == nil ? 0.75 : 1))
                .contentTransition(.opacity)
                .animation(reduceMotion ? nil : .easeInOut(duration: 0.25), value: invalidWordMessage)
        }
        .multilineTextAlignment(.center)
    }

    private var attempts: some View {
        HStack(spacing: AppLayout.anagramAnswerTileSpacing) {
            ForEach(0..<DecifrViewModel.attemptLimit, id: \.self) { index in
                let used = index < guesses.count
                let shape = RoundedRectangle(cornerRadius: AppLayout.decifrCapsuleCornerRadius)
                shape.fill(used ? Color.decifrRightPlace : .appSurface)
                    .overlay { shape.strokeBorder(used ? Color.decifrRightPlace : .appGridLine) }
                    .frame(width: AppLayout.decifrCapsuleWidth, height: AppLayout.decifrCapsuleHeight)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(guesses.count) of \(DecifrViewModel.attemptLimit) guesses used")
    }
}
