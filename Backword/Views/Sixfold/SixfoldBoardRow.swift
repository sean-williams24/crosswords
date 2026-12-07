import SwiftUI

struct SixfoldBoardRow: View {
    let word: String
    var feedback: [SixfoldLetterFeedback]?
    let sizing: LetterRowSizing
    var revealsCells = false
    var flipsWinningTiles = false

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var visibleCount = 0

    var body: some View {
        let letters = Array(word)
        HStack(spacing: sizing.spacing) {
            ForEach(0..<SixfoldViewModel.wordLength, id: \.self) { index in
                let visible = !revealsCells || reduceMotion || index < visibleCount
                let letter = index < letters.count ? String(letters[index]) : ""
                let state = feedback?[index]
                let isActive = feedback == nil && index == letters.count
                tile(letter, feedback: state, isActive: isActive, index: index)
                    .opacity(visible ? 1 : 0)
                    .offset(y: visible ? 0 : sizing.spacing)
            }
        }
        .task(id: reduceMotion) {
            guard revealsCells else { return }
            if reduceMotion {
                visibleCount = SixfoldViewModel.wordLength
                return
            }
            for index in visibleCount..<SixfoldViewModel.wordLength {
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
    private func tile(_ letter: String, feedback: SixfoldLetterFeedback?, isActive: Bool, index: Int) -> some View {
        if flipsWinningTiles {
            SixfoldWinningTile(index: index) { showsFeedback in
                cell(letter, feedback: feedback, isActive: isActive, showsFeedback: showsFeedback)
            }
        } else {
            cell(letter, feedback: feedback, isActive: isActive)
        }
    }

    private func cell(
        _ letter: String,
        feedback: SixfoldLetterFeedback?,
        isActive: Bool,
        showsFeedback: Bool = true
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: AppLayout.keyboardKeyCornerRadius)
        let visibleFeedback = showsFeedback ? feedback : nil
        return ZStack {
            shape.fill(visibleFeedback?.fill ?? .appGridLine)
            if isActive { shape.fill(Color.sixfoldRightPlace.opacity(0.24)) }
            Text(letter)
                .font(AppFont.header(AppLayout.sixfoldLetterFontSize))
                .foregroundStyle(visibleFeedback?.textColor ?? .appTextPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
        }
        .frame(width: sizing.cellSize, height: sizing.cellSize)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(feedback.map { "\(letter), \($0.label)" } ?? letter)
    }
}
