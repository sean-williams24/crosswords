import SwiftUI

struct SixfoldBoardView: View {
    private enum ScrollTarget { case top, bottom }

    let guesses: [SixfoldGuess]
    let draft: String?
    let message: String?
    let winningGuessID: String?

    var body: some View {
        GeometryReader { geometry in
            let sizing = LetterRowSizing(
                count: SixfoldViewModel.wordLength,
                availableWidth: geometry.size.width - 2 * AppLayout.screenPadding,
                preferredCellSize: AppLayout.sixfoldPreferredCellSize,
                spacing: AppLayout.backwordLetterCellSpacing
            )

            ScrollViewReader { proxy in
                BottomFadingScrollView {
                    VStack(spacing: sizing.spacing) {
                        introduction.id(ScrollTarget.top)
                        attempts.padding(.vertical, AppLayout.backwordLetterCellSpacing)
                        ForEach(guesses) { guess in
                            SixfoldBoardRow(
                                word: guess.word,
                                feedback: guess.feedback,
                                sizing: sizing,
                                flipsWinningTiles: guess.id == winningGuessID
                            )
                        }
                        if let draft {
                            SixfoldBoardRow(word: draft, sizing: sizing, revealsCells: !guesses.isEmpty)
                                .id(guesses.count)
                                .accessibilityElement(children: .ignore)
                                .accessibilityLabel(draft.isEmpty ? "Current guess, empty" : "Current guess, \(draft.map(String.init).joined(separator: ", "))")
                        }
                        if let message {
                            Text(message)
                                .font(AppFont.caption())
                                .multilineTextAlignment(.center)
                        }
                        // Keep the active row above the fade when scrolling to the end.
                        Color.clear.frame(height: AppLayout.gameScrollFadeHeight).id(ScrollTarget.bottom)
                    }
                    .frame(maxWidth: AppLayout.sixfoldBoardMaxWidth)
                    .frame(maxWidth: .infinity)
                    .padding(.horizontal, AppLayout.screenPadding)
                    .padding(.top, AppLayout.screenPadding)
                }
                .onChange(of: guesses.count) { _, count in
                    if count == 0 {
                        proxy.scrollTo(ScrollTarget.top, anchor: .top)
                    } else {
                        proxy.scrollTo(ScrollTarget.bottom, anchor: .bottom)
                    }
                }
                .onChange(of: draft?.count == SixfoldViewModel.wordLength) { _, isFull in
                    if isFull { proxy.scrollTo(ScrollTarget.bottom, anchor: .bottom) }
                }
                .onChange(of: message) { _, message in
                    if message != nil { proxy.scrollTo(ScrollTarget.bottom, anchor: .bottom) }
                }
            }
        }
    }

    private var introduction: some View {
        VStack(spacing: AppLayout.backwordLetterCellSpacing) {
            Text("Deduce")
                .font(AppFont.header())
                .accessibilityAddTraits(.isHeader)
            Text("Find the hidden word in six guesses.")
                .font(AppFont.body())
                .foregroundStyle(Color.appTextPrimary.opacity(0.75))
        }
        .multilineTextAlignment(.center)
    }

    private var attempts: some View {
        HStack(spacing: AppLayout.anagramAnswerTileSpacing) {
            ForEach(0..<SixfoldViewModel.attemptLimit, id: \.self) { index in
                let used = index < guesses.count
                let shape = RoundedRectangle(cornerRadius: AppLayout.sixfoldCapsuleCornerRadius)
                shape.fill(used ? Color.sixfoldRightPlace : .appSurface)
                    .overlay { shape.strokeBorder(used ? Color.sixfoldRightPlace : .appGridLine) }
                    .frame(width: AppLayout.sixfoldCapsuleWidth, height: AppLayout.sixfoldCapsuleHeight)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(guesses.count) of \(SixfoldViewModel.attemptLimit) guesses used")
    }
}
