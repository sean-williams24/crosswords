//  BackwordInstructionsContentView.swift

import SwiftUI

struct BackwordInstructionsContentView: View {
    @Binding var mode: BackwordMode
    var showsRulesUpdateNotice = false

    @ScaledMetric private var iconFrame: CGFloat = 20
    private let cellFrame: CGFloat = 30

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

                revealExample

                Divider()
                    .background(Color.appGridLine)
                    .padding(.top, 8)

                ScoringRuleView.backword(title: "Scoring")
            }
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .background(Color.appBackground)
    }

    private var revealExample: some View {
        let revealedLetters = ["B", "", "N", "", "", ""]
        return VStack(spacing: 10) {
            Text("If the answer is BUNDLE, a guess of BANTER reveals B and N.")
                .font(AppFont.caption())
                .foregroundColor(.appTextSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 4) {
                ForEach(revealedLetters.indices, id: \.self) { index in
                    exampleCell(letter: revealedLetters[index])
                }
            }
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
            .accessibilityHidden(true)
        }
        .frame(maxWidth: .infinity)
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

    private func exampleCell(letter: String) -> some View {
        ZStack {
            RoundedRectangle(cornerRadius: 6)
                .fill(Color.appSurface)
                .overlay(
                    RoundedRectangle(cornerRadius: 6)
                        .strokeBorder(
                            letter.isEmpty ? Color.appGridLine : Color.appAccent.opacity(0.5),
                            lineWidth: 1.5
                        )
                )
            Text(letter)
                .font(AppFont.gridLetter(16))
                .foregroundColor(.appTextPrimary)
        }
        .frame(width: cellFrame, height: cellFrame)
    }
}

#Preview {
    BackwordInstructionsContentView()
}
