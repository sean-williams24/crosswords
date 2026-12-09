import SwiftUI

struct DecifrBoardRow: View {
    let word: String?
    var feedback: [DecifrLetterFeedback]?
    let sizing: LetterRowSizing
    var revealsCells = false
    var flipsWinningTiles = false

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var visibleCount = 0

    var body: some View {
        let letters = Array(word ?? "")
        HStack(spacing: sizing.spacing) {
            ForEach(0..<DecifrViewModel.wordLength, id: \.self) { index in
                let visible = !revealsCells || reduceMotion || index < visibleCount
                let letter = index < letters.count ? String(letters[index]) : ""
                let state = feedback?[index]
                let isActive = word != nil && feedback == nil && index == letters.count
                tile(letter, feedback: state, isActive: isActive, index: index)
                    .opacity(word != nil && visible ? 1 : AppLayout.decifrUnusedTileOpacity)
            }
        }
        .task(id: reduceMotion) {
            guard revealsCells else { return }
            if reduceMotion {
                visibleCount = DecifrViewModel.wordLength
                return
            }
            for index in visibleCount..<DecifrViewModel.wordLength {
                do {
                    try await Task.sleep(for: .milliseconds(40))
                } catch {
                    return
                }
                guard !Task.isCancelled else { return }
                withAnimation(.easeOut(duration: 0.18)) { visibleCount = index + 1 }
            }
        }
    }

    @ViewBuilder
    private func tile(_ letter: String, feedback: DecifrLetterFeedback?, isActive: Bool, index: Int) -> some View {
        if flipsWinningTiles {
            DecifrWinningTile(index: index) { showsFeedback in
                cell(letter, feedback: feedback, isActive: isActive, showsFeedback: showsFeedback)
            }
        } else {
            cell(letter, feedback: feedback, isActive: isActive)
        }
    }

    private func cell(
        _ letter: String,
        feedback: DecifrLetterFeedback?,
        isActive: Bool,
        showsFeedback: Bool = true
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: AppLayout.keyboardKeyCornerRadius)
        let visibleFeedback = showsFeedback ? feedback : nil
        return ZStack {
            shape.fill(visibleFeedback?.fill ?? .appGridLine)
            if isActive { shape.fill(Color.decifrRightPlace.opacity(0.24)) }
            Text(letter)
                .font(AppFont.header(AppLayout.decifrLetterFontSize))
                .foregroundStyle(visibleFeedback?.textColor ?? .appTextPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
        }
        .frame(width: sizing.cellSize, height: sizing.cellSize)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(feedback.map { "\(letter), \($0.label)" } ?? letter)
    }
}
