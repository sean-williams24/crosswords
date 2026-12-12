import Foundation

enum HomeGamePreviewSamples {
    struct CrosswordCell {
        let isOpen: Bool
        let isHighlighted: Bool
        let clueNumber: Int?
    }

    static let backwordClue = "PACKAGE"
    static let backwordWord = "BUNDLE"
    static let backwordLockedIndices = Set(zip("BANTER", backwordWord).enumerated().compactMap { index, letters in
        letters.0 == letters.1 ? index : nil
    })
    static let decifrFadedRows = [0.08, 0.16, 0.28]
    static let decifrGuesses = ["DIRECT", "DEICER", "DECIFR"].map { DecifrGuess(word: $0, answer: "DECIFR") }
    static let midwordFirst = "FLASH"
    static let midwordWord = "LIGHT"
    static let midwordSecond = "HOUSE"
    static let anagramLetters = "GRAMANA"
    static let quickCrossword = crossword(["**.**", "****.", "**+**", ".****", "**.**"])
    static let proCrossword = crossword(["**.***.", "*****.*", ".***.**", "..*+*..", "**.***.", "*.*****", ".***.**"])

    private static func crossword(_ pattern: [String]) -> [[CrosswordCell]] {
        let rows = pattern.map(Array.init)
        func isOpen(_ row: Int, _ column: Int) -> Bool {
            rows.indices.contains(row) && rows[row].indices.contains(column) && rows[row][column] != "."
        }

        var nextNumber = 1
        return rows.indices.map { row in
            rows[row].indices.map { column in
                let open = isOpen(row, column)
                let startsAcross = !isOpen(row, column - 1) && isOpen(row, column + 1)
                let startsDown = !isOpen(row - 1, column) && isOpen(row + 1, column)
                let number = open && (startsAcross || startsDown) ? nextNumber : nil
                if number != nil { nextNumber += 1 }
                return CrosswordCell(isOpen: open, isHighlighted: rows[row][column] == "+", clueNumber: number)
            }
        }
    }
}
