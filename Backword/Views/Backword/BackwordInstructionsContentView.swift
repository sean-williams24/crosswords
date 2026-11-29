//  BackwordInstructionsContentView.swift

import SwiftUI

struct BackwordInstructionsContentView: View {
    @Binding var mode: BackwordMode
    var showsRulesUpdateNotice = false

    @ScaledMetric private var iconFrame: CGFloat = 20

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
                BackwordModeToggle(mode: $mode)

                Divider()
                    .background(Color.appGridLine)

                if showsRulesUpdateNotice {
                    BackwordRulesUpdateNotice()
                }

                VStack(alignment: .leading, spacing: 10) {
                    instructionRow(number: "1", text: BackwordOnboardingStep.connectedLetters.text(for: mode))
                    instructionRow(number: "2", text: BackwordOnboardingStep.freeReveals.text(for: mode))
                    instructionRow(number: "3", text: BackwordOnboardingStep.scoring.text(for: mode))
                }

                Divider()
                    .background(Color.appGridLine)

                BackwordRevealExamplesView()

                Divider()
                    .background(Color.appGridLine)
                    .padding(.top, 8)

                ScoringRuleView.backword(title: "Scoring")
            }
            .padding(AppLayout.screenPadding)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Color.appBackground)
    }

    private func instructionRow(number: String?, text: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            if let number {
                Text(number)
                    .font(AppFont.clueLabel(13))
                    .foregroundColor(.white)
                    .frame(width: iconFrame, height: iconFrame)
                    .background(Color.appAccent)
                    .clipShape(Circle())
            } else {
                Image(systemName: "info.circle")
                    .foregroundColor(.appCorrect)
            }
            Text(text)
                .font(AppFont.body(14))
                .foregroundColor(.appTextSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

#Preview {
    BackwordInstructionsContentView()
}
