import SwiftUI

struct SixfoldInstructionsView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: AppLayout.backwordInstructionSectionSpacing) {
                    Text("Enter a six-letter word and press Submit. You have six guesses to find the hidden word.")
                        .font(AppFont.body())
                    ForEach(SixfoldLetterFeedback.allCases, id: \.self) { feedback in
                        guideRow(feedback)
                    }
                }
                .frame(maxWidth: AppLayout.sixfoldBoardMaxWidth, alignment: .leading)
                .frame(maxWidth: .infinity)
                .padding(AppLayout.screenPadding)
            }
            .background(Color.appBackground)
            .navigationTitle("How to Play")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(Color.sixfoldRightPlace)
                    }
                    .accessibilityLabel("Close How to Play")
                }
            }
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
        }
    }

    private func guideRow(_ feedback: SixfoldLetterFeedback) -> some View {
        HStack(alignment: .top, spacing: AppLayout.backwordInstructionRowSpacing) {
            RoundedRectangle(cornerRadius: AppLayout.sixfoldCapsuleCornerRadius)
                .fill(feedback.fill)
                .frame(width: AppLayout.keyboardPadding, height: AppLayout.keyboardPadding)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: AppLayout.backwordInstructionCellSpacing) {
                Text(feedback.label).font(AppFont.body().bold())
                Text(description(for: feedback)).font(AppFont.body())
            }
            .accessibilityElement(children: .combine)
        }
    }

    private func description(for feedback: SixfoldLetterFeedback) -> String {
        switch feedback {
        case .rightPlace: "The letter is in the right position."
        case .elsewhere: "The letter is in the word in a different position."
        case .noMatch: "There are no more copies of this letter to match."
        }
    }
}
