import SwiftUI

/// Aligns the visible artwork rather than the PNGs' differing transparent margins.
struct HomeDailyChallengeCelebrationLogo: View {
    enum Style {
        case celebration, compact, completion

        var logoHeight: CGFloat {
            switch self {
            case .celebration: AppLayout.homeDailyCelebrationLogoHeight
            case .compact: AppLayout.profileDailyLogoHeight
            case .completion: AppLayout.dailyCompletionLogoHeight
            }
        }

        var gameTitleSize: CGFloat {
            switch self {
            case .celebration: AppLayout.homeDailyCelebrationGameTitleSize
            case .compact: AppLayout.profileDailyGameTitleSize
            case .completion: AppLayout.dailyCompletionAnagramTitleSize
            }
        }
    }

    @Environment(\.colorScheme) private var colorScheme
    @ScaledMetric private var height: CGFloat
    let game: DailyChallengeGame
    private let style: Style

    init(game: DailyChallengeGame, compact: Bool = false) {
        self.init(game: game, style: compact ? .compact : .celebration)
    }

    init(game: DailyChallengeGame, style: Style) {
        self.game = game
        self.style = style
        _height = ScaledMetric(wrappedValue: style.logoHeight)
    }

    @ViewBuilder
    var body: some View {
        switch game {
        case .backword:
            let usesLightArtwork = colorScheme == .light && style != .completion
            artwork(
                Image(usesLightArtwork ? "BackWordLogo - Light" : "BackWordLogo"),
                canvas: AppLayout.homeDailyCelebrationBackwordCanvasSize,
                bounds: usesLightArtwork
                    ? AppLayout.homeDailyCelebrationBackwordLightArtworkBounds
                    : AppLayout.homeDailyCelebrationBackwordDarkArtworkBounds
            )
        case .crossword:
            let title = Text("QUICK CROSSWORD")
                .font(style == .completion ? AppFont.clueLabel(AppLayout.dailyCompletionCrosswordTitleSize) : AppFont.clueLabel())
                .tracking(2)
                .lineLimit(1)
                .minimumScaleFactor(0.2)
                .fixedSize(horizontal: false, vertical: true)
            if style == .completion {
                title.foregroundStyle(Color.dailyCardTitle)
                    .environment(\.colorScheme, BackwordAppearance.colorScheme)
            } else {
                title.foregroundStyle(.clear).overlay {
                    QuickCrosswordCardBackground(cornerRadius: 0)
                        .overlay(Color.appTextPrimary.opacity(colorScheme == .dark ? 0.52 : 0.31))
                        .mask(title)
                        .accessibilityHidden(true)
                }
            }
        case .anagram, .decifr:
            let cardTitleColor: Color = game == .decifr ? .decifrOnRightPlace : .anagramHomeCardTitle(for: colorScheme)
            Text(game.displayName.uppercased())
                .font(AppFont.clueLabel(style.gameTitleSize))
                .tracking(2)
                .foregroundStyle(style == .completion ? cardTitleColor : game.homeProgressColor)
                .lineLimit(1)
                .minimumScaleFactor(0.2)
                .fixedSize(horizontal: false, vertical: true)
        case .midword:
            if style == .completion {
                MidwordHomeCardLogo(height: AppLayout.dailyCompletionMidwordLogoHeight)
            } else {
                artwork(
                    Image("MidwordLogo").renderingMode(colorScheme == .dark ? .template : .original),
                    canvas: AppLayout.homeDailyCelebrationMidwordCanvasSize,
                    bounds: AppLayout.homeDailyCelebrationMidwordArtworkBounds
                )
                .foregroundStyle(AppGradient.midwordLogo)
            }
        }
    }

    private func artwork(_ image: Image, canvas: CGSize, bounds: CGRect) -> some View {
        let scale = height / bounds.height
        // Normalize layout without clipping: the asset's 2x/3x variants have
        // different transparent margins. Let their full ink draw into row padding.
        return image.resizable()
            .frame(width: canvas.width * scale, height: canvas.height * scale)
            .offset(x: -bounds.minX * scale, y: -bounds.minY * scale)
            .frame(width: bounds.width * scale, height: height, alignment: .topLeading)
    }
}
