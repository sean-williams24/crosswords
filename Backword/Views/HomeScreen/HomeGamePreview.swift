import SwiftUI

struct HomeGamePreview: View {
    let game: HomeGamesLayout.Game
    var maximumBoardWidth: CGFloat = AppLayout.homeGamePreviewBoardWidth

    var body: some View {
        GeometryReader { geometry in
            let width = max(0, min(geometry.size.width, geometry.size.height, maximumBoardWidth))
            board(width: width)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .padding(AppLayout.homeGamePreviewInset)
        .background {
            RoundedRectangle(cornerRadius: AppLayout.homeGamePreviewCornerRadius)
                .fill(Color.appSplashBackground)
                .overlay {
                    RoundedRectangle(cornerRadius: AppLayout.homeGamePreviewCornerRadius)
                        .fill(tint.opacity(0.10))
                }
        }
        .overlay {
            RoundedRectangle(cornerRadius: AppLayout.homeGamePreviewCornerRadius)
                .strokeBorder(Color.appTextPrimary.opacity(0.15))
        }
        .environment(\.colorScheme, .dark)
        .dynamicTypeSize(.large)
        .accessibilityHidden(true)
        .allowsHitTesting(false)
    }

    @ViewBuilder
    private func board(width: CGFloat) -> some View {
        switch game {
        case .decifr:
            decifrBoard(width: width)
        case .backword:
            backwordBoard(width: width)
        case .quickCrossword:
            crosswordBoard(HomeGamePreviewSamples.quickCrossword, width: width)
        case .midword:
            VStack(spacing: AppLayout.homeGamePreviewInset) {
                sampleLabel(HomeGamePreviewSamples.midwordFirst, width: width, alignment: .leading)
                letterRow(HomeGamePreviewSamples.midwordWord, count: 5, width: width) { _ in
                    (.midwordAccent.opacity(0.4), .appTextPrimary, .midwordAccent)
                }
                sampleLabel(HomeGamePreviewSamples.midwordSecond, width: width, alignment: .trailing)
            }
        case .anagram:
            letterRow(HomeGamePreviewSamples.anagramLetters, count: 7, width: width)
        case .proCrossword:
            crosswordBoard(HomeGamePreviewSamples.proCrossword, width: width)
        }
    }

    private func backwordBoard(width: CGFloat) -> some View {
        VStack(spacing: AppLayout.homeGamePreviewInset) {
            sampleLabel("Clue: \(HomeGamePreviewSamples.backwordClue)", width: width)
            HStack(spacing: AppLayout.gridSpacing) {
                ForEach(0..<5) { index in
                    RoundedRectangle(cornerRadius: AppLayout.cellCornerRadius)
                        .fill(index == 0 ? Color.appAccent : Color.appGridLine)
                }
            }
            .frame(width: width * 0.8, height: AppLayout.homeGamePreviewCapsuleHeight)
            letterRow(HomeGamePreviewSamples.backwordWord, count: 6, width: width) { index in
                HomeGamePreviewSamples.backwordLockedIndices.contains(index)
                    ? (.appCorrect.opacity(0.25), .appTextPrimary, .appCorrect)
                    : (.appSurface, .appTextPrimary, .appGridLine)
            }
        }
    }

    private func decifrBoard(width: CGFloat) -> some View {
        let width = min(width, AppLayout.homeGamePreviewCrosswordWidth)
        return VStack(spacing: AppLayout.gridSpacing) {
            ForEach(HomeGamePreviewSamples.decifrFadedRows, id: \.self) { opacity in
                letterRow("", count: 6, width: width)
                    .opacity(opacity)
            }
            ForEach(HomeGamePreviewSamples.decifrGuesses) { guess in
                letterRow(guess.word, count: 6, width: width) { index in
                    let feedback = guess.feedback[index]
                    return (feedback.fill, feedback.textColor, .clear)
                }
            }
        }
    }

    private func crosswordBoard(_ rows: [[HomeGamePreviewSamples.CrosswordCell]], width: CGFloat) -> some View {
        let size = LetterRowSizing(
            count: rows.count, availableWidth: min(width, AppLayout.homeGamePreviewCrosswordWidth),
            preferredCellSize: AppLayout.homeGamePreviewTileSize, spacing: AppLayout.gridSpacing
        )
        return VStack(spacing: size.spacing) {
            ForEach(rows.indices, id: \.self) { row in
                HStack(spacing: size.spacing) {
                    ForEach(rows[row].indices, id: \.self) { column in
                        let cell = rows[row][column]
                        let shape = RoundedRectangle(cornerRadius: AppLayout.cellCornerRadius)
                        shape.fill(cell.isHighlighted ? tint : cell.isOpen ? tint.opacity(0.25) : .appSplashBackground)
                            .overlay { shape.strokeBorder(tint.opacity(cell.isOpen ? 0.85 : 0.35)) }
                            .frame(width: size.cellSize, height: size.cellSize)
                            .overlay(alignment: .topLeading) {
                                if let number = cell.clueNumber {
                                    Text("\(number)")
                                        .font(AppFont.clueLabel(size.cellSize * AppLayout.homeGamePreviewClueSizeRatio))
                                        .foregroundStyle(Color.appTextPrimary)
                                        .lineLimit(1)
                                        .minimumScaleFactor(0.5)
                                        .padding([.top, .leading], size.cellSize * AppLayout.homeGamePreviewClueInsetRatio)
                                }
                            }
                            .clipShape(shape)
                    }
                }
            }
        }
    }

    private func sampleLabel(_ text: String, width: CGFloat, alignment: Alignment = .center) -> some View {
        Text(text)
            .font(AppFont.clueLabel(AppLayout.homeGamePreviewLabelSize))
            .foregroundStyle(Color.appTextPrimary)
            .lineLimit(1)
            .minimumScaleFactor(0.65)
            .frame(width: width, alignment: alignment)
    }

    private func letterRow(
        _ word: String, count: Int, width: CGFloat,
        colors: ((Int) -> (fill: Color, ink: Color, border: Color))? = nil
    ) -> some View {
        let letters = Array(word)
        let size = LetterRowSizing(count: count, availableWidth: width,
                                   preferredCellSize: AppLayout.homeGamePreviewTileSize, spacing: AppLayout.gridSpacing)
        return HStack(spacing: size.spacing) {
            ForEach(0..<count, id: \.self) { index in
                let palette = colors?(index) ?? (.appSurface, .appTextPrimary, tint)
                let shape = RoundedRectangle(cornerRadius: AppLayout.cellCornerRadius)
                shape.fill(palette.fill)
                    .overlay { shape.strokeBorder(palette.border) }
                    .overlay {
                        if letters.indices.contains(index) {
                            Text(String(letters[index]))
                                .font(AppFont.clueLabel(size.cellSize * 0.65))
                                .foregroundStyle(palette.ink)
                        }
                    }
                    .frame(width: size.cellSize, height: size.cellSize)
            }
        }
    }

    private var tint: Color {
        switch game {
        case .decifr: .decifrRightPlace
        case .backword: .homeDailyBackword
        case .quickCrossword, .proCrossword: .crosswordHomePreviewTint
        case .midword: .midwordAccent
        case .anagram: .anagramOrange
        }
    }
}
