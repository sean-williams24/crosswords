import SwiftUI

struct HomeGameCardResult: View {
    let game: HomeGamesLayout.Game
    let score: Int?
    var backgroundColorScheme: ColorScheme = .light
    var appColorScheme: ColorScheme? = nil

    var isVisible: Bool { score != nil || dimensions != nil }

    var dimensions: String? {
        guard score == nil else { return nil }
        switch game {
        case .quickCrossword: return "9×9"
        case .proCrossword: return "13×13"
        default: return nil
        }
    }

    var body: some View {
        if let score {
            HStack(spacing: AnagramHomeCardLayout.identitySpacing) {
                Text("\(score)")
                    .font(AppFont.header(24))
                    .foregroundStyle(scoreForeground)
                Text("/ 5")
                    .font(AppFont.header(12))
                    .foregroundStyle(scoreMaximumForeground)
            }
            .fixedSize(horizontal: true, vertical: false)
            .allowsHitTesting(false)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(score) of 5 points")
            .accessibilityHidden(game == .anagram || game == .decifr)
        } else if let dimensions {
            Text(dimensions)
                .font(AppFont.caption())
                .foregroundStyle(game == .quickCrossword ? Color.dailyCardDescription : .appTextSecondary)
                .fixedSize(horizontal: true, vertical: false)
        }
    }

    var scoreForeground: Color {
        if (appColorScheme ?? backgroundColorScheme) == .light {
            return game == .anagram ? .anagramHomeCardForeground : .homeCardScoreLightForeground
        }
        return cardForeground
    }

    private var cardForeground: Color {
        switch game {
        case .quickCrossword, .proCrossword: return .appTextPrimary
        case .backword where backgroundColorScheme == .dark: return .appTextPrimary
        default: return .decifrOnRightPlace
        }
    }

    var scoreMaximumForeground: Color {
        if game == .anagram && (appColorScheme ?? backgroundColorScheme) == .light {
            return Color.anagramHomeCardForeground.opacity(0.7)
        }
        return cardForeground.opacity(0.7)
    }
}
