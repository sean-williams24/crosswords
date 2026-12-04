//  BackwordInstructionsContentView.swift

import SwiftUI

struct BackwordInstructionsContentView: View {
    struct InstructionSection {
        let step: BackwordOnboardingStep
        var example: BackwordRevealExamplesView.Section? = nil
    }

    static func instructionSections(for mode: BackwordMode) -> [InstructionSection] {
        [
            InstructionSection(step: .connectedLetters, example: .exactMatch),
            InstructionSection(step: .freeReveals, example: mode == .easy ? .freeLetters : nil),
            InstructionSection(step: .scoring)
        ]
    }

    @Binding var mode: BackwordMode
    var showsRulesUpdateNotice = false

    init(
        mode: Binding<BackwordMode> = .constant(.normal),
        showsRulesUpdateNotice: Bool = false
    ) {
        _mode = mode
        self.showsRulesUpdateNotice = showsRulesUpdateNotice
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {

                if showsRulesUpdateNotice {
                    BackwordRulesUpdateNotice()
                }

                instructions

                Divider()
                    .background(Color.appGridLine)

                BackwordModeToggle(mode: $mode)

                Divider()
                    .background(Color.appGridLine)

                ScoringRuleView.backword(title: "Scoring")
            }
            .padding(AppLayout.screenPadding)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Color.appBackground)
    }

    private var instructions: some View {
        VStack(alignment: .leading, spacing: AppLayout.backwordInstructionSectionSpacing) {
            instructionText(BackwordViewModel.guessPrompt)

            ForEach(Self.instructionSections(for: mode), id: \.step) { section in
                VStack(alignment: .leading, spacing: AppLayout.backwordInstructionRowSpacing) {
                    instructionText(section.step.text(for: mode))

                    if let example = section.example {
                        BackwordRevealExamplesView(section: example)
                    }
                }
            }
        }
    }

    private func instructionText(_ text: String) -> some View {
        Text(text)
            .font(AppFont.backwordInstruction)
            .foregroundStyle(Color.appTextSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

#Preview {
    BackwordInstructionsContentView()
}
