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
    @StateObject private var onboarding = DecifrOnboardingViewModel()
    @State private var sheet: Sheet?
    @State private var pendingSheet: Sheet?
    @State private var showsCompletion = false
    @State private var completionPending = false
    @State private var returnHome = false
    @State private var winningGuessID: String?

    var body: some View {
        GameDynamicTypeContainer {
            VStack(spacing: 0) {
                DecifrNavigationBar(
                    showStats: daily == nil ? nil : openStats,
                    isStatsDisabled: winningGuessID != nil && !reduceMotion,
                    showRules: { requestSheet(.rules) },
                    showsInfoTip: Binding(
                        get: { onboarding.showsInfoTip },
                        set: { if !$0 { onboarding.dismissInfoTip() } }
                    )
                )
                DecifrBoardView(
                    guesses: viewModel.guesses,
                    draft: viewModel.outcome == .playing ? viewModel.draft : nil,
                    unusedRowCount: viewModel.unusedRowCount,
                    boardMessage: viewModel.boardMessage,
                    subtitle: viewModel.subtitle,
                    showsInvalidWord: viewModel.invalidWordMessage != nil,
                    winningGuessID: winningGuessID
                )
                controls
            }
        }
        .background(Color.appBackground.ignoresSafeArea())
        .blur(radius: sheet == .rules ? AppLayout.sheetBackgroundBlurRadius : 0)
        .toolbar(.hidden, for: .navigationBar)
        .navigationBarBackButtonHidden()
        .enableSwipeBack()
        .sheet(item: $sheet, onDismiss: {
            onboarding.rulesDidDismiss()
            sheetDidDismiss()
        }) { sheet in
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
        .onAppear {
            if daily != nil, onboarding.begin() { sheet = .rules }
        }
        .task(id: pendingSheet) {
            guard let requested = pendingSheet else { return }
            do { try await Task.sleep(for: .milliseconds(350)) }
            catch { return }
            pendingSheet = nil
            presentSheet(requested)
        }
        .task(id: sheet == nil && !showsCompletion && pendingSheet == nil && onboarding.instructionsSeen) {
            guard sheet == nil, !showsCompletion, pendingSheet == nil, onboarding.instructionsSeen else { return }
            // Allow the sheet dismissal animation to finish before presenting a popover.
            do { try await Task.sleep(for: .milliseconds(350)) }
            catch { return }
            onboarding.presentInfoTip()
        }
        .task(id: viewModel.outcome) { await showCompletion() }
    }

    private func requestSheet(_ requested: Sheet) {
        if onboarding.showsInfoTip {
            onboarding.dismissInfoTip()
            pendingSheet = requested
        } else {
            presentSheet(requested)
        }
    }

    private func presentSheet(_ requested: Sheet) {
        if requested == .stats && viewModel.outcome != .playing {
            showsCompletion = true
        } else {
            sheet = requested
        }
    }

    private func openStats() {
        requestSheet(.stats)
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
            if viewModel.canStartNextPuzzle {
                GameSubmitButton(
                    backgroundColor: .decifrRightPlace,
                    textColor: .decifrOnRightPlace,
                    title: "Next puzzle"
                ) {
                    winningGuessID = nil
                    viewModel.nextPuzzle()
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
