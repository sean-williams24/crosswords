import SwiftUI

struct DecifrInstructionsView: View {
    @Environment(\.dismiss) private var dismiss
    @ScaledMetric private var iconSize = AppLayout.gameInstructionIconSize
    let isPractice: Bool

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: AppLayout.gameInstructionSectionSpacing) {
                    gameplay
                    sectionDivider
                    example

                    if !isPractice {
                        sectionDivider
                        scoring
                    }
                }
                .frame(maxWidth: AppLayout.decifrBoardMaxWidth, alignment: .leading)
                .padding(AppLayout.screenPadding)
                .frame(maxWidth: .infinity)
            }
            .background(Color.appBackground)
            .navigationTitle("How to Play")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(Color.decifrRightPlace)
                    }
                    .accessibilityLabel("Close How to Play")
                }
            }
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
        }
    }

    private var gameplay: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            sectionTitle(
                isPractice ? "Six guesses to decipher the word" : "Six guesses to decipher today’s word",
                icon: "rectangle.stack"
            )
            instructionRow("Enter a valid six-letter word and tap Submit.", icon: "textformat.abc")
        }
    }

    private var example: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            sectionTitle("Read the tiles", icon: "checkmark.circle")
            DecifrInstructionsExampleView()
        }
    }

    private var scoring: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            sectionTitle("Scoring", icon: "star.circle")
            ForEach(ScoringRuleView.decifrRows, id: \.0) { label, points in
                HStack(alignment: .firstTextBaseline) {
                    Text(label)
                        .font(AppFont.body(14))
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer()
                    Text(points)
                        .font(AppFont.clueLabel(14))
                        .foregroundStyle(Color.decifrRightPlace)
                        .fixedSize()
                }
                .accessibilityElement(children: .combine)
            }

            Text("Solves add points to your rolling 14-day rating.")
                .font(AppFont.body(14))
                .fixedSize(horizontal: false, vertical: true)
        }
        .foregroundStyle(Color.appTextPrimary)
    }

    private var sectionDivider: some View {
        Divider()
            .overlay(Color.decifrRightPlace.opacity(0.25))
    }

    private func sectionTitle(_ title: String, icon: String) -> some View {
        HStack(alignment: .top, spacing: AppLayout.gameInstructionItemSpacing) {
            instructionIcon(icon)
            Text(title)
                .font(AppFont.clueLabel(15))
                .foregroundStyle(Color.appTextPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityAddTraits(.isHeader)
    }

    private func instructionRow(_ text: String, icon: String) -> some View {
        HStack(alignment: .top, spacing: AppLayout.gameInstructionRowSpacing) {
            instructionIcon(icon)
            Text(text)
                .font(AppFont.body(14))
                .foregroundStyle(Color.appTextPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func instructionIcon(_ name: String) -> some View {
        Image(systemName: name)
            .font(AppFont.clueLabel(14))
            .foregroundStyle(Color.decifrRightPlace)
            .frame(width: iconSize, height: iconSize)
            .accessibilityHidden(true)
    }
}
