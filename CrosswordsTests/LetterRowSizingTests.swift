import CoreGraphics
import SwiftUI
import Testing
import UIKit
@testable import Backword

@Suite("Fitted letter rows")
struct LetterRowSizingTests {
    @MainActor
    @Test("Backword history uses the live board's tile size and spacing",
          arguments: [UserInterfaceSizeClass.compact, .regular], [CGFloat(280), 353, 640])
    func backwordHistoryMatchesLiveBoard(sizeClass: UserInterfaceSizeClass, width: CGFloat) {
        let cellSize = AppLayout(sizeClass: sizeClass).backwordLetterCellSize
        #expect(cellSize == AppLayout.decifrPreferredCellSize)
        let row = BackwordGuessRow(
            guess: "CASTLE",
            matchingLetters: [],
            correctlyPositionedIndices: [],
            showFeedback: false,
            isWinningGuess: false,
            cellSize: cellSize
        )
        let fitted = UIHostingController(rootView: row)
            .sizeThatFits(in: CGSize(width: width, height: 200))

        #expect(abs(fitted.width - width) < 0.5)
        #expect(abs(fitted.height - cellSize) < 0.5)
    }

    @Test("Backword uses Decifr's larger preferred cells and fits phone widths")
    func backwordCellSizing() {
        #expect(AppLayout(sizeClass: .compact).backwordLetterCellSize == 68)
        #expect(AppLayout(sizeClass: .regular).backwordLetterCellSize == 68)
        for width: CGFloat in [320, 393, 768] {
            let availableWidth = width - 2 * AppLayout.screenPadding
            let sizing = LetterRowSizing(
                count: 6, availableWidth: availableWidth,
                preferredCellSize: AppLayout(sizeClass: .compact).backwordLetterCellSize,
                spacing: AppLayout.backwordLetterCellSpacing
            )
            if width > 320 { #expect(sizing.cellSize > 44) }
            #expect(sizing.cellSize <= AppLayout.decifrPreferredCellSize)
            #expect(6 * sizing.cellSize + 5 * sizing.spacing <= availableWidth + 0.001)
        }
    }

    @Test("All supported word lengths fit narrow screens and larger cell sizes", arguments: 3...6)
    func supportedLengthsFit(count: Int) {
        for width: CGFloat in [200, 280, 320, 350, 600] {
            for preferredSize: CGFloat in [44, 56, 80, 280] {
                for spacing: CGFloat in [6, 7, 8] {
                    let sizing = LetterRowSizing(
                        count: count, availableWidth: width,
                        preferredCellSize: preferredSize, spacing: spacing
                    )
                    let rowWidth = CGFloat(count) * sizing.cellSize + CGFloat(count - 1) * sizing.spacing

                    #expect(rowWidth <= width + 0.001)
                    #expect(sizing.cellSize > 0)
                    #expect(sizing.cellSize <= preferredSize)
                    #expect(abs(sizing.cellSize / preferredSize - sizing.spacing / spacing) < 0.001)
                }
            }
        }
    }

    @Test("Short rows keep their preferred cell size on wider screens")
    func preferredSizeWhenSpaceAllows() {
        let sizing = LetterRowSizing(count: 3, availableWidth: 350, preferredCellSize: 56, spacing: 7)
        #expect(sizing.cellSize == 56)
        #expect(sizing.spacing == 7)
    }

    @Test("Six-letter input fills the available width instead of overflowing")
    func sixLetterInputFits() {
        let sizing = LetterRowSizing(count: 6, availableWidth: 280, preferredCellSize: 56, spacing: 7)
        #expect(sizing.cellSize < 56)
        #expect(abs(6 * sizing.cellSize + 5 * sizing.spacing - 280) < 0.001)
    }

    @MainActor
    @Test("Midword prompt edges mirror each other around the fitted answer cells", arguments: [false, true])
    func midwordPromptAlignment(isCompact: Bool) {
        let width: CGFloat = isCompact ? 280 : 520
        let count = isCompact ? 6 : 3
        let top = UIView()
        let bottom = UIView()
        let cells = (0..<count).map { _ in UIView() }

        let host = UIHostingController(rootView:
            MidwordBoardLayout {
                Text(isCompact ? "COUNTERCLOCKWISE" : "HIT")
                    .font(AppFont.clueLabel(26))
                    .lineLimit(2)
                    .background(BoardMarker(view: top))
                FittedLetterRow(count: count, preferredCellSize: AppLayout.midwordInputCellSize,
                                spacing: AppLayout.midwordInputCellSpacing) { index, size in
                    BoardMarker(view: cells[index]).frame(width: size, height: size)
                }
                Text("HOOD")
                    .font(AppFont.clueLabel(26))
                    .background(BoardMarker(view: bottom))
            }
            .frame(width: width)
            .environment(\.layoutDirection, .leftToRight)
            .environment(\.dynamicTypeSize, .large)
        )
        let size = host.sizeThatFits(in: CGSize(width: width, height: 1_000))
        withLaidOutHostingController(host, size: size) {
            for view in [top, bottom] + cells {
                #expect(view.isDescendant(of: host.view))
            }
            let topFrame = top.convert(top.bounds, to: host.view)
            let bottomFrame = bottom.convert(bottom.bounds, to: host.view)
            let answerFrame = cells[0].convert(cells[0].bounds, to: host.view)
                .union(cells[count - 1].convert(cells[count - 1].bounds, to: host.view))

            #expect(abs(answerFrame.midX - width / 2) < 0.5)
            #expect(abs((answerFrame.minX - topFrame.maxX) - (bottomFrame.minX - answerFrame.maxX)) < 0.5)
            if isCompact {
                #expect(abs(topFrame.maxX - width / 2) < 0.5)
            } else {
                #expect(abs(bottomFrame.maxX - width) < 0.5)
            }
        }
    }

    private struct BoardMarker: UIViewRepresentable {
        let view: UIView

        func makeUIView(context: Context) -> UIView { view }
        func updateUIView(_ uiView: UIView, context: Context) {}
    }

    @Test("Completion celebration stays within the row width", arguments: 3...6)
    func celebrationFits(count: Int) {
        let scale = AppLayout.midwordCompletionCelebrationScale
        let sizing = LetterRowSizing(
            count: count, availableWidth: 240,
            preferredCellSize: 80, spacing: AppLayout.midwordCompletionCellSpacing,
            maximumScale: scale
        )
        let rowWidth = CGFloat(count) * sizing.cellSize + CGFloat(count - 1) * sizing.spacing
        #expect(rowWidth * scale <= 240.001)
    }

    @Test("Empty rows and unavailable width produce nonnegative sizes")
    func emptyOrUnavailableWidth() {
        for (count, width) in [(0, 280), (6, 0), (6, -10)] {
            let sizing = LetterRowSizing(
                count: count, availableWidth: CGFloat(width), preferredCellSize: 56, spacing: 7
            )
            #expect(sizing.cellSize == 0)
            #expect(sizing.spacing == 0)
        }
    }
}
