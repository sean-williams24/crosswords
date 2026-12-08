import SwiftUI

struct DecifrView: View {
    private enum Sheet: String, Identifiable {
        case rules, stats
        var id: String { rawValue }
    }

    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ObservedObject var viewModel: DecifrViewModel
    var daily: DecifrDayViewModel? = nil
    @State private var sheet: Sheet?
    @State private var showsCompletion = false
    @State private var completionPending = false
    @State private var returnHome = false
    @State private var winningGuessID: String?

    var body: some View {
        GameDynamicTypeContainer {
            VStack(spacing: 0) {
                DecifrBoardView(
                    guesses: viewModel.guesses,
                    draft: viewModel.outcome == .playing ? viewModel.draft : nil,
                    message: viewModel.message,
                    winningGuessID: winningGuessID
                )
                controls
            }
        }
        .background(Color.appBackground.ignoresSafeArea())
        .blur(radius: sheet == .rules ? AppLayout.sheetBackgroundBlurRadius : 0)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { sheet = .rules } label: {
                    Image(systemName: "info.circle")
                }
                .accessibilityLabel("How to Play")
            }
            if daily != nil {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        if viewModel.outcome == .playing {
                            sheet = .stats
                        } else {
                            showsCompletion = true
                        }
                    } label: {
                        Image(systemName: "chart.bar")
                    }
                    .accessibilityLabel("Decifr stats")
                    .disabled(winningGuessID != nil && !reduceMotion)
                }
            }
        }
        .toolbarBackground(Color.appBackground, for: .navigationBar)
        .toolbarBackground(.visible, for: .navigationBar)
        .sheet(item: $sheet, onDismiss: sheetDidDismiss) { sheet in
            if sheet == .rules {
                DecifrInstructionsView(isPractice: viewModel.isPractice)
                    .presentationDetents([.fraction(0.85)])
                    .presentationDragIndicator(.visible)
            } else if let daily {
                DecifrStatsSheet(day: daily, game: viewModel, isCompletion: false) {}
            }
        }
        .dailyGameCompletionSheet(isPresented: $showsCompletion, onDismiss: sheetDidDismiss) {
            if let daily {
                DecifrStatsSheet(day: daily, game: viewModel, isCompletion: true) {
                    returnHome = true
                    showsCompletion = false
                }
            }
        }
        .task(id: viewModel.outcome) { await showCompletion() }
    }

    private func showCompletion() async {
        guard daily != nil, viewModel.outcome != .playing else { return }
        if winningGuessID != nil && !reduceMotion {
            do { try await Task.sleep(for: .milliseconds(DecifrWinReveal.totalMilliseconds)) }
            catch { return }
        }
        winningGuessID = nil
        if sheet == nil {
            showsCompletion = true
        } else {
            completionPending = true
        }
    }

    private func sheetDidDismiss() {
        if returnHome {
            returnHome = false
            dismiss()
        } else if completionPending {
            completionPending = false
            showsCompletion = true
        }
    }

    private var controls: some View {
        VStack(spacing: 0) {
            if let result = viewModel.result {
                VStack(spacing: AppLayout.backwordLetterCellSpacing) {
                    Text(result)
                        .font(AppFont.body())
                        .multilineTextAlignment(.center)
                    if let score = viewModel.dailyScore {
                        Text("\(score) / 5 points")
                            .font(AppFont.caption())
                    }
                    if viewModel.isPractice {
                        GameSubmitButton(
                            backgroundColor: .decifrRightPlace,
                            textColor: .decifrOnRightPlace,
                            title: "Next puzzle"
                        ) {
                            winningGuessID = nil
                            viewModel.nextPuzzle()
                        }
                    }
                }
                .padding(.horizontal, AppLayout.screenPadding)
            } else if viewModel.canSubmit {
                GameSubmitButton(backgroundColor: .decifrRightPlace, textColor: .decifrOnRightPlace) {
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
