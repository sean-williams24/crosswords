import SwiftUI

struct DailyHomeCardBackground: View {
    @Environment(\.colorScheme) private var colorScheme
    let game: DailyChallengeGame

    var body: some View {
        switch game {
        case .backword:
            Color.backwordBackground
                .environment(\.colorScheme, BackwordCardAppearance.backgroundColorScheme(for: colorScheme))
                .background(Color.appCrosswordBackground.environment(\.colorScheme, BackwordAppearance.colorScheme))
        case .crossword:
            QuickCrosswordCardBackground(colorScheme: colorScheme)
        case .anagram:
            Color.anagramHomeCardBackground
        case .midword:
            Color.midwordAccent
        case .decifr:
            Color.decifrRightPlace
        }
    }
}
