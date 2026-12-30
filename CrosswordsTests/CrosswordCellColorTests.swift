import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Crossword cell number colour")
struct CrosswordCellColorTests {
    @Test("Only the selected number is white, including when selection moves",
          arguments: [UIUserInterfaceStyle.light, .dark], [false, true])
    func selectedNumberColor(style: UIUserInterfaceStyle, isWeekly: Bool) {
        let sample = isWeekly ? Puzzle.sample13x13 : Puzzle.sample
        let puzzle = Puzzle(
            id: "cell-colour-tests-\(UUID().uuidString)",
            puzzleNumber: sample.puzzleNumber,
            date: sample.date,
            size: sample.size,
            cells: sample.cells,
            clues: sample.clues
        )
        let viewModel = GameViewModel(puzzle: puzzle, persistProgress: { _ in })
        let first = CellView(row: 0, col: 0, viewModel: viewModel)
        let other = CellView(row: 0, col: 3, viewModel: viewModel)
        let traits = UITraitCollection(userInterfaceStyle: style)

        #expect(puzzle.cells[0][0].clueNumber != nil)
        #expect(puzzle.cells[0][3].clueNumber != nil)
        #expect(viewModel.isSelected(row: 0, col: 0))
        #expect(viewModel.isInActiveWord(row: 0, col: 3))
        #expect(UIColor(first.clueNumberColor).resolvedColor(with: traits)
            == UIColor(Color.white).resolvedColor(with: traits))
        #expect(UIColor(other.clueNumberColor).resolvedColor(with: traits)
            == UIColor(Color.appTextSecondary).resolvedColor(with: traits))

        viewModel.selectCell(row: 0, col: 3)
        #expect(UIColor(first.clueNumberColor).resolvedColor(with: traits)
            == UIColor(Color.appTextSecondary).resolvedColor(with: traits))
        #expect(UIColor(other.clueNumberColor).resolvedColor(with: traits)
            == UIColor(Color.white).resolvedColor(with: traits))
    }
}
