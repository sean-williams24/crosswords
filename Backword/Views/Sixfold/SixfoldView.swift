import SwiftUI

struct SixfoldView: View {
    @ObservedObject var viewModel: SixfoldViewModel
    @State private var showsInstructions = false
    @State private var winningGuessID: String?

    var body: some View {
        GameDynamicTypeContainer {
            VStack(spacing: 0) {
                SixfoldBoardView(
                    guesses: viewModel.guesses,
                    draft: viewModel.outcome == .playing ? viewModel.draft : nil,
                    message: viewModel.message,
                    winningGuessID: winningGuessID
                )
                controls
            }
        }
        .background(Color.appBackground.ignoresSafeArea())
        .blur(radius: showsInstructions ? AppLayout.sheetBackgroundBlurRadius : 0)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showsInstructions = true } label: {
                    Image(systemName: "info.circle")
                }
                .accessibilityLabel("How to Play")
            }
        }
        .toolbarBackground(Color.appBackground, for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .sheet(isPresented: $showsInstructions) {
            SixfoldInstructionsView()
                .presentationDetents([.fraction(0.85)])
                .presentationDragIndicator(.visible)
        }
    }

    private var controls: some View {
        VStack(spacing: 0) {
            if let result = viewModel.result {
                VStack(spacing: AppLayout.backwordLetterCellSpacing) {
                    Text(result)
                        .font(AppFont.body())
                        .multilineTextAlignment(.center)
                    if viewModel.isPractice {
                        GameSubmitButton(
                            backgroundColor: .sixfoldRightPlace,
                            textColor: .sixfoldOnRightPlace,
                            title: "Next puzzle"
                        ) {
                            winningGuessID = nil
                            viewModel.nextPuzzle()
                        }
                    }
                }
                .padding(.horizontal, AppLayout.screenPadding)
            } else if viewModel.canSubmit {
                GameSubmitButton(backgroundColor: .sixfoldRightPlace, textColor: .sixfoldOnRightPlace) {
                    winningGuessID = viewModel.submitGuess()?.id
                }
                .padding(.horizontal, AppLayout.screenPadding)
            }

            let feedback = viewModel.keyboardFeedback
            CustomKeyboardView(onKeyTap: viewModel.enterLetter, onDelete: viewModel.deleteLetter) { key in
                guard let letter = key.first, let state = feedback[letter] else { return nil }
                return KeyboardRowsView.LetterAppearance(
                    fill: state.fill,
                    textColor: state.textColor,
                    accessibilityLabel: "\(key), \(state.label)"
                )
            }
            .disabled(viewModel.outcome != .playing)
        }
        .background(Color.appBackground)
    }
}
