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

    @ScaledMetric private var iconSize = AppLayout.gameInstructionIconSize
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
            VStack(alignment: .leading, spacing: AppLayout.gameInstructionSectionSpacing) {
                if showsRulesUpdateNotice {
                    BackwordRulesUpdateNotice()
                }

                gameplay
                sectionDivider
                letterRules
                sectionDivider
                BackwordModeToggle(mode: $mode)
                sectionDivider
                scoring
            }
            .font(AppFont.body(14))
            .foregroundStyle(Color.appTextPrimary)
            .frame(maxWidth: AppLayout.decifrBoardMaxWidth, alignment: .leading)
            .padding(AppLayout.screenPadding)
            .frame(maxWidth: .infinity)
        }
        .background(Color.appBackground)
    }

    private var gameplay: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            sectionTitle(BackwordViewModel.guessPrompt, icon: "rectangle.stack")
            Text("Enter a valid six-letter word and tap Submit.")
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var letterRules: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionSectionSpacing) {
            ForEach(Self.instructionSections(for: mode).filter { $0.step != .scoring }, id: \.step) { section in
                VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
                    sectionTitle(
                        section.step == .connectedLetters ? "Lock in the letters" : "Bonus letters",
                        icon: section.step == .connectedLetters ? "checkmark.circle" : "lightbulb"
                    )
                    Text(section.step.text(for: mode))
                        .fixedSize(horizontal: false, vertical: true)
                    if section.step == .connectedLetters {
                        Text("Letters in the wrong position aren’t highlighted, even if they’re in the answer.")
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    if let example = section.example {
                        BackwordRevealExamplesView(section: example)
                    }
                }
                if section.step == .connectedLetters {
                    sectionDivider
                }
            }
        }
    }

    private var scoring: some View {
        VStack(alignment: .leading, spacing: AppLayout.gameInstructionItemSpacing) {
            sectionTitle("Scoring", icon: "star.circle")
            Text(BackwordOnboardingStep.scoring.text(for: mode))
                .fixedSize(horizontal: false, vertical: true)
            ForEach(ScoringRuleView.backword().rows, id: \.0) { label, points in
                HStack(alignment: .firstTextBaseline) {
                    Text(label)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer()
                    Text(points)
                        .font(AppFont.clueLabel(14))
                        .foregroundStyle(Color.appAccent)
                        .fixedSize()
                }
                .accessibilityElement(children: .combine)
            }
            Text("Solves add points to your rolling 14-day rating.")
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var sectionDivider: some View {
        Divider()
            .overlay(Color.appAccent.opacity(0.25))
    }

    private func sectionTitle(_ title: String, icon: String) -> some View {
        HStack(alignment: .top, spacing: AppLayout.gameInstructionItemSpacing) {
            Image(systemName: icon)
                .font(AppFont.clueLabel(14))
                .foregroundStyle(Color.appAccent)
                .frame(width: iconSize, height: iconSize)
                .accessibilityHidden(true)
            Text(title)
                .font(AppFont.clueLabel(15))
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityAddTraits(.isHeader)
    }
}

#Preview {
    BackwordInstructionsContentView()
}
