import SwiftUI

struct AnagramLetterGrid: View {
    enum Section {
        case answer
        case tray
    }

    let puzzle: AnagramPuzzle
    let progress: AnagramProgress
    let section: Section
    let place: (Int) -> Void

    init(puzzle: AnagramPuzzle, progress: AnagramProgress, section: Section, place: @escaping (Int) -> Void = { _ in }) {
        self.puzzle = puzzle
        self.progress = progress
        self.section = section
        self.place = place
    }

    private var answerColumns: [GridItem] {
        Array(
            repeating: GridItem(.flexible(minimum: 0), spacing: AppLayout.anagramAnswerTileSpacing),
            count: puzzle.length
        )
    }

    var body: some View {
        Group {
            switch section {
            case .answer:
                answer
            case .tray:
                tray
            }
        }
    }

    private var answer: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(progress.answerLabel)
                .font(AppFont.clueLabel())
                .foregroundStyle(Color.anagramOrange)
                .dynamicTypeSize(...DynamicTypeSize.accessibility1)
            LazyVGrid(columns: answerColumns, spacing: AppLayout.anagramAnswerTileSpacing) {
                ForEach(0..<puzzle.length, id: \.self) { cell in
                    answerCell(cell)
                }
            }
        }
    }

    private var tray: some View {
        VStack(alignment: .leading, spacing: 8) {
//            Text("TAP LETTERS IN ORDER")
//                .font(AppFont.clueLabel())
//                .foregroundStyle(Color.anagramOrange)
            AnagramTrayLayout(spacing: AppLayout.anagramTrayTileSpacing) {
                ForEach(progress.trayOrder, id: \.self) { tile in
                    trayCell(tile)
                }
            }
        }
    }

    private func answerCell(_ index: Int) -> some View {
        let letter = progress.answerCellLetters(for: puzzle)[index]
        let locked = progress.outcome != .gaveUp && progress.lockedCellIndices.contains(index)
        let color: Color = progress.outcome == .gaveUp ? .anagramGaveUp : .anagramOrange
        return ZStack {
            Rectangle()
                .fill(letter == nil ? Color.anagramSurface : color)
            Rectangle()
                .strokeBorder(color, lineWidth: locked ? 3 : 1)
            if let letter {
                Text(String(letter))
                    .font(AppFont.header(24))
                    .foregroundStyle(Color.anagramOnOrange)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Answer cell \(index + 1), \(letter.map { String($0) } ?? "empty")\(locked ? ", hint locked" : "")")
    }

    private func trayCell(_ tile: Int) -> some View {
        let available = progress.outcome != .gaveUp && progress.availableTileIDs.contains(tile)
        return Button { place(tile) } label: {
            ZStack {
                Rectangle()
                    .fill(available ? Color.anagramOrange : Color.anagramSurface)
                if available {
                    Text(String(Array(puzzle.initialScramble)[tile]))
                        .font(AppFont.header(24))
                        .foregroundStyle(Color.anagramOnOrange)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                }
            }
        }
        .buttonStyle(.plain)
        .disabled(!available || progress.isComplete)
        .accessibilityLabel(available ? "Place \(Array(puzzle.initialScramble)[tile]), tile \(tile + 1)" : "Tile \(tile + 1), empty")
    }
}
