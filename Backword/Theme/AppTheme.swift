import SwiftUI

enum AppColorSchemePreference {
    static let lightValue = 1
    static let darkValue = 2
    static let systemValue = 3
    static let defaultValue = systemValue

    static func colorScheme(for value: Int) -> ColorScheme? {
        switch value {
        case lightValue: return .light
        case darkValue: return .dark
        default: return nil
        }
    }
}

// MARK: - Semantic Colors

extension Color {
    static let appBackground = Color("Background")
    static let appSplashBackground = Color.black
    static let appModalBackdrop = Color.black.opacity(0.40)
    static let appSurface = Color("Surface")
    static let appShareButtonBackground = Color("ShareButtonBackground")
    static let appGridLine = Color("GridLine")
    static let appAccent = Color("Accent")
    static let appOnAccent = Color.white
    static let dailyCompletionForegroundShadow = Color.black.opacity(0.75)
    static let appInstructionIcon = Color("InstructionIcon")
    static let appCorrect = Color("Correct")
    static let appGaveUp = Color("GaveUp")
    static let appTextPrimary = Color("TextPrimary")
    static let appTextHeading = Color("TextHeading")
    static let appTextSecondary = Color("TextSecondary")
    static let statsHomeBarForeground = Color("StatsHomeBarForeground")
    static let appCoralText = Color("HomeDailyCrossword")
    static let dailyCardTitle = Color("DailyCardTitle")
    static let dailyCardDescription = Color("DailyCardDescription")
    static let homeCardBrightnessOverlay = Color.white
    static let crosswordHomePreviewTint = Color(white: 107 / 255)
    static func homeCardBadgeForeground(for colorScheme: ColorScheme, lightForeground: Color = .white) -> Color {
        colorScheme == .light ? lightForeground : Color(white: 239 / 255)
    }
    static let homeCardScoreLightForeground = Color.white
    static let homeArchiveBorder = Color.white
    static func homeCardProOnlyForeground(for colorScheme: ColorScheme) -> Color {
        colorScheme == .light ? .black : .white
    }
    static let solvedGold = Color("SolvedGold")
    static let appCrosswordBackground = Color("CrosswordBackground")
    static let backwordBackground = Color("BackwordBackground")
    static let shareCardDailyBackground = Color("ShareCardDaily")
    static let shareCardWeeklyBackground = Color("ShareCardWeekly")
    static let shareCardBackwordStatLabel = Color("ShareCardBackwordStatLabel")
    static let shareCardDailyStatLabel = Color("ShareCardDailyStatLabel")
    static let shareCardWeeklyStatLabel = Color("ShareCardWeeklyStatLabel")
    static let midwordBackground = Color("MidwordBackground")
    static let midwordAccent = Color("MidwordAccent")
    static let midwordInactiveCellBorder = Color("MidwordInactiveCellBorder")
    static let midwordText = Color("MidwordText")
    static let midwordOnAccent = Color("MidwordOnAccent")
    static let midwordHomeCardForeground = Color("MidwordHomeCardForeground")
    static let anagramOrange = Color("AnagramOrange")
    static let anagramGaveUp = Color("AnagramGaveUp")
    static let anagramHomeCardBackground = Color("AnagramHomeCardBackground")
    static let anagramHomeCardForeground = Color("AnagramHomeCardForeground")
    static let anagramHomeCardTitle = Color.anagramOrange
    static let anagramSurface = Color("AnagramSurface")
    static let anagramInk = Color("AnagramInk")
    static let anagramSecondary = Color("AnagramSecondary")
    static let anagramOnOrange = Color("AnagramOnOrange")
    static let decifrRightPlace = Color(red: 155 / 255, green: 128 / 255, blue: 199 / 255)
    static func decifrCompletionAccent(for colorScheme: ColorScheme) -> Color {
        colorScheme == .light
            ? Color(red: 103 / 255, green: 66 / 255, blue: 156 / 255)
            : Color(red: 208 / 255, green: 182 / 255, blue: 255 / 255)
    }
    static let decifrOnRightPlace = Color(red: 35 / 255, green: 23 / 255, blue: 53 / 255)
    static let decifrElsewhere = Color(red: 255 / 255, green: 111 / 255, blue: 97 / 255)
    static let decifrOnElsewhere = Color(red: 72 / 255, green: 39 / 255, blue: 35 / 255)
    static let decifrNoMatch = Color("DecifrNoMatch")
    static let homeDailyBackword = Color("HomeDailyBackword")
    static let homeDailyAnagram = Color("HomeDailyAnagram")
    static let homeDailyMidword = Color("HomeDailyMidword")
    static let homeDailyDecifr = Color("HomeDailyDecifr")
}

extension DecifrLetterFeedback {
    var fill: Color {
        switch self {
        case .rightPlace: .decifrRightPlace
        case .elsewhere: .decifrElsewhere
        case .noMatch: .decifrNoMatch
        }
    }

    var textColor: Color {
        switch self {
        case .rightPlace: .decifrOnRightPlace
        case .elsewhere: .decifrOnElsewhere
        case .noMatch: .appTextPrimary
        }
    }
}

extension DailyChallengeGame {
    var homeProgressColor: Color {
        switch self {
        case .backword: return .homeDailyBackword
        case .crossword: return .appCoralText
        case .anagram: return .homeDailyAnagram
        case .midword: return .homeDailyMidword
        case .decifr: return .homeDailyDecifr
        }
    }
}

enum AppGradient {
    static let quickCardBase = Gradient(stops: [
        .init(color: Color(red: 52/255, green: 39/255, blue: 39/255), location: 0.04),
        .init(color: Color(red: 117/255, green: 51/255, blue: 45/255), location: 0.51),
        .init(color: Color(red: 161/255, green: 52/255, blue: 45/255), location: 1)
    ])

    static let quickCardGlow = Gradient(stops: [
        .init(color: Color(red: 1, green: 75/255, blue: 61/255), location: 0.20),
        .init(color: Color(red: 239/255, green: 61/255, blue: 49/255, opacity: 0.85), location: 0.45),
        .init(color: .clear, location: 1)
    ])

    static let quickCardDark = Gradient(colors: [
        Color(red: 116/255, green: 41/255, blue: 44/255),
        Color(red: 209/255, green: 55/255, blue: 58/255)
    ])

    // The stacked gameplay wordmark uses the same hard colour split as the web.
    static let midwordLogo = LinearGradient(
        stops: [
            .init(color: .midwordAccent, location: 0),
            .init(color: .midwordAccent, location: 0.49),
            .init(color: .midwordText, location: 0.49),
            .init(color: .midwordText, location: 1)
        ],
        startPoint: .top,
        endPoint: .bottom
    )

    static let pro = LinearGradient(
        colors: [
            Color(red: 0.85, green: 0.65, blue: 0.25),
            Color(red: 0.78, green: 0.52, blue: 0.20),
            Color(red: 0.85, green: 0.65, blue: 0.25)
        ],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
}

/// Keeps the home-screen Backword card visually consistent with its dark design
/// in either system appearance.
enum BackwordAppearance {
    static let colorScheme: ColorScheme = .dark
}

/// Pro Home cards retain their dark surface and readable content in both themes.
enum WeeklyCrosswordCardAppearance {
    static let colorScheme: ColorScheme = .dark
}

enum BackwordCardAppearance {
    /// The card keeps dark, high-contrast content, while its background follows
    /// the system appearance so Light Mode can use the pastel lavender asset.
    static func backgroundColorScheme(for systemColorScheme: ColorScheme) -> ColorScheme {
        systemColorScheme
    }

    static func correctCellStyle(for systemColorScheme: ColorScheme) -> BackwordCorrectCellStyle {
        systemColorScheme == .light ? .whiteHomeCard : .game
    }

    static func badgeBorderStyle(for systemColorScheme: ColorScheme) -> HomeCardBadgeBorderStyle {
        .none
    }
}

enum BackwordCorrectCellStyle: Equatable {
    case game
    case whiteHomeCard
}

enum HomeCardBadgeBorderStyle: Equatable {
    case none
    case white
}

enum HomeCardAppearance {
    static let lightModeBrightnessOverlayOpacity = 0.1

    static func backgroundColorScheme(for systemColorScheme: ColorScheme) -> ColorScheme {
        systemColorScheme
    }

    static func shouldBrightenBackground(for colorScheme: ColorScheme) -> Bool {
        colorScheme == .light
    }
}

enum AdFreeExperienceButtonAppearance {
    static func backgroundOpacity(for colorScheme: ColorScheme, isArchiveCard: Bool) -> Double {
        isArchiveCard && colorScheme == .light ? 0.5 : 0.26
    }
}

// MARK: - Typography

enum AppFont {
    static let clueLabelFontName = "Outfit-Black"
    static let settingsAccountIcon: Font = .title3
    static let settingsRowChevron: Font = .caption.weight(.semibold)
    static let dailyCompletionChevron: Font = .caption2.weight(.semibold)
    static let backwordInstruction = body(14)
    static let timedGameTimer = header(20)

    static func header(_ size: CGFloat = 32) -> Font {
        .custom("Outfit-Bold", size: size, relativeTo: .largeTitle)
    }

    static func gridLetter(_ size: CGFloat = 20) -> Font {
        .system(size: size, weight: .semibold, design: .monospaced)
//        .custom("Outfit-SemiBold", size: size, relativeTo: .title3)
    }

    static func clueNumber(_ size: CGFloat = 8) -> Font {
        .custom("Outfit-Regular", size: size, relativeTo: .caption2)
    }

    static func clueLabel(_ size: CGFloat = 12) -> Font {
        .custom(clueLabelFontName, size: size, relativeTo: .caption)
    }

    static func clueText(_ size: CGFloat = 15) -> Font {
        .custom("Inter-Thin", size: size, relativeTo: .body)
    }

    static func body(_ size: CGFloat = 16) -> Font {
        .custom("Outfit-Regular", size: size, relativeTo: .body)
    }

    static func caption(_ size: CGFloat = 13) -> Font {
        .custom("Outfit-Regular", size: size, relativeTo: .footnote)
    }

    static func statNumber(_ size: CGFloat = 48) -> Font {
        .custom("Outfit-Bold", size: size, relativeTo: .largeTitle)
    }

    /// The share card is exported at a fixed 1080px canvas, so its typography
    /// must not change with the device's Dynamic Type setting.
    static func shareCardTitle(_ size: CGFloat) -> Font {
        .custom("Outfit-Bold", fixedSize: size)
    }

    static func shareCardValue(_ size: CGFloat) -> Font {
        .custom("Outfit-SemiBold", fixedSize: size)
    }
}

// MARK: - Spacing & Layout

struct AppLayout {
    static let brandLogoHeight: CGFloat = 38
    static let brandHomeLogoHeight: CGFloat = brandLogoHeight / 2
    static let brandAccountLogoWidth: CGFloat = 180
    static let accountSignInIntroductionSpacing: CGFloat = 12
    static let brandSplashLogoWidth: CGFloat = 320
    static let paywallProLogoHeight: CGFloat = 48
    static let paywallProLogoTrailingOffset: CGFloat = 34
    // Compensate for the original PRO bitmap's transparent top margin.
    static let paywallProLogoSpacing: CGFloat = -10
    static let homeProLogoHeight: CGFloat = 18
    static let homeProLogoTrailingOffset: CGFloat = paywallProLogoTrailingOffset * homeProLogoHeight / paywallProLogoHeight
    static let homeProLogoSpacing: CGFloat = paywallProLogoSpacing * homeProLogoHeight / paywallProLogoHeight
    let sizeClass: UserInterfaceSizeClass?

    // Statically available constants
    static let gridSpacing: CGFloat = 2
    static let cellCornerRadius: CGFloat = 2
    static let cardCornerRadius: CGFloat = 12
    static let homeCardBadgeFontSize: CGFloat = 11
    static let homeCardBadgeHorizontalPadding: CGFloat = 10
    static let homeCardBadgeVerticalPadding: CGFloat = 5
    static let homeCardBadgeSpacing: CGFloat = 4
    static let proCrosswordCardBorderWidth: CGFloat = 1.5
    static let homeCardLogoHeight: CGFloat = 56
    static let midwordHomeCardLogoHeight: CGFloat = 40
    static let homeCardLetterCellSize: CGFloat = 32
    static let homeGameTitleIssueSpacing: CGFloat = 10
    static let homeGameDetailedTitleStreakSpacing: CGFloat = 12
    static let homeGameDetailedIssuePreviewSpacing: CGFloat = 4
    static let homeGamePreviewSpacing: CGFloat = 12
    static let homeGamePreviewInset: CGFloat = 7
    static let homeGamePreviewCornerRadius: CGFloat = 6
    static let homeGamePreviewMaxWidth: CGFloat = 184
    static let homeGamePreviewIdealCardWidth: CGFloat = 320
    static let homeGamePreviewStackedHeight: CGFloat = 120
    static let homeThreeColumnMinimumWidth: CGFloat = 900
    static let homeGamePreviewLargeHeight: CGFloat = 180
    static let homeGamePreviewLargeBoardWidth: CGFloat = 240
    static let homeGamePreviewBoardWidth: CGFloat = 152
    static let homeGamePreviewCrosswordWidth: CGFloat = 104
    static let homeGamePreviewTileSize: CGFloat = 24
    static let homeGamePreviewClueSizeRatio: CGFloat = 0.40
    static let homeGamePreviewClueInsetRatio: CGFloat = 0.12
    static let homeGamePreviewLabelSize: CGFloat = 12
    static let homeGamePreviewCapsuleHeight: CGFloat = 5
    static let cardHeightSmall: CGFloat = 144
    static let cardHeightLarge: CGFloat = 194
    static let settingsAccountRowSpacing: CGFloat = 12
    static let settingsAccountTextSpacing: CGFloat = 2
    static let settingsAccountTitleSize: CGFloat = 15
    static let screenPadding: CGFloat = 20
    static let screenPaddingLarge: CGFloat = 45
    static let anagramAnswerTileSpacing: CGFloat = 6
    static let anagramTrayTileSpacing: CGFloat = 8
    static let anagramBottomDockInset: CGFloat = 40
    static let anagramTrayPreferredTileSize: CGFloat = 52
    static let timedGameTimerPenaltySpacing: CGFloat = 8
    static let statsHistoryRowInset: CGFloat = 14
    static let statsHomeButtonVerticalPadding: CGFloat = 14
    static let statsHomeButtonHorizontalPadding: CGFloat = 8
    static let statsHomeBarVerticalPadding: CGFloat = 8
    static let minimumTouchTarget: CGFloat = 44
    static let gameToolbarHintSpacing: CGFloat = 4
    static let gameToolbarActionSpacing: CGFloat = 8
    static let keyboardPadding: CGFloat = 16
    static let keyboardKeyCornerRadius: CGFloat = 6
    static let keyboardActionHorizontalPadding: CGFloat = 14
    static let keyboardActionBottomSpacing: CGFloat = 12
    static let statsHistoryScoreColumnWidth: CGFloat = 50
    static let statsHistoryAccessibleScoreColumnWidth: CGFloat = 60
    static let statsHistoryTimeColumnWidth: CGFloat = 72
    static let statsHistoryScoreChipSize: CGFloat = 24
    static let dailyCompletionGridWidth: CGFloat = 238
    static let weeklyCompletionGridWidth: CGFloat = 286
    static let completionGridSpacing: CGFloat = 2
    static let dailyCompletionGridLetterSize: CGFloat = 13
    static let weeklyCompletionGridLetterSize: CGFloat = 8
    static let completionSparkleSize: CGFloat = 15
    static let homeNavigationIconGlyphSize: CGFloat = 20
    static let homeTabBarTopPadding: CGFloat = 8
    static let homeArchiveContentSpacing: CGFloat = 10
    static let homeArchiveTitleSize: CGFloat = 24
    static let homeArchiveBorderWidth: CGFloat = 1
    static let profileDailySpacing: CGFloat = 10
    static let profileDailyPadding: CGFloat = 20
    static let profileDailyRowHeight: CGFloat = 38
    static let profileDailyRowHorizontalPadding: CGFloat = 12
    static let profileDailyRowVerticalPadding: CGFloat = 6
    static let profileDailyAccessibilityLogoTopPadding: CGFloat = 6
    static let profileDailyLogoHeight: CGFloat = 26
    static let profileDailyGameTitleSize: CGFloat = 17
    static let profileDailyScoreSize: CGFloat = 22
    static let profileDailyMarkerWidth: CGFloat = 36
    static let dailyCompletionLogoHeight: CGFloat = 38
    static let dailyCompletionMidwordLogoHeight: CGFloat = 46
    static let dailyCompletionAnagramTitleSize: CGFloat = 22
    static let dailyCompletionCrosswordTitleSize: CGFloat = 17
    static let dailyCompletionCardSpacing: CGFloat = 20
    static let dailyCompletionChevronInset: CGFloat = 12
    static let dailyCompletionChevronLaneWidth: CGFloat = 20
    static let dailyCompletionForegroundShadowRadius: CGFloat = 1
    static let dailyIntervlsGuideScreenBlurRadius: CGFloat = 6
    static let dailyIntervlsGuidePointsSize: CGFloat = 12
    static let dailyIntervlsGuideMarkerWidth: CGFloat = 44
    static let homeDailyMarkerWidth: CGFloat = 22
    static let homeDailyMarkerHeight: CGFloat = 8
    static let homeDailyMarkerSpacing: CGFloat = 4
    static let homeDailyMarkerCornerRadius: CGFloat = 3
    static let homeDailyMarkerMinimumUnfilledWidth: CGFloat = 4
    static let homeDailySummarySpacing: CGFloat = 9
    static let homeDailySummaryLineSpacing: CGFloat = 5
    static let homeDailyMarkerBorderWidth: CGFloat = 1
    static let homeDailyMarkerCelebrationScale: CGFloat = 1.7
    static let homeDailyMarkerCelebrationLift: CGFloat = 3
    static let homeDailyMarkerCelebrationGlow: CGFloat = 5
    static let homeDailyLabelSize: CGFloat = 10
    static let homeDailyCardBorderWidth: CGFloat = 1
    static let homeDailyCelebrationPadding: CGFloat = 14
    static let homeDailyCelebrationMaxWidth: CGFloat = 400
    static let homeDailyCelebrationMargin: CGFloat = 20
    static let homeDailyCelebrationCardPadding: CGFloat = 24
    static let homeDailyCelebrationCornerRadius: CGFloat = 28
    static let homeDailyCelebrationSpacing: CGFloat = 16
    static let homeDailyCelebrationRowSpacing: CGFloat = 8
    static let homeDailyCelebrationRowHeight: CGFloat = 44
    static let homeDailyCelebrationLogoHeight: CGFloat = 32
    // Artwork bounds exclude transparent margins in the existing 1x assets.
    static let homeDailyCelebrationBackwordCanvasSize = CGSize(width: 341, height: 174)
    static let homeDailyCelebrationBackwordDarkArtworkBounds = CGRect(x: 53, y: 30, width: 244, height: 106)
    static let homeDailyCelebrationBackwordLightArtworkBounds = CGRect(x: 53, y: 29, width: 244, height: 107)
    static let homeDailyCelebrationMidwordCanvasSize = CGSize(width: 128, height: 74)
    static let homeDailyCelebrationMidwordArtworkBounds = CGRect(x: 6, y: 8, width: 115, height: 58)
    static let homeDailyCelebrationTitleSize: CGFloat = 20
    static let homeDailyCelebrationGameTitleSize: CGFloat = 20
    static let homeDailyCelebrationScoreSize: CGFloat = 28
    static let homeDailyCelebrationTotalSize: CGFloat = 56
    static let homeDailyCelebrationRevealOffset: CGFloat = 16
    static let onboardingInstructionIconSize: CGFloat = 18
    static let backwordOnboardingOKButtonSize: CGFloat = 32
    static let homeCardIssueNumberFontSize: CGFloat = 12
    static let sheetBackgroundBlurRadius: CGFloat = 4
    static let gameMaximumDynamicTypeSize: DynamicTypeSize = .xxxLarge
    static let backwordLetterCellSpacing: CGFloat = 8
    static let backwordInstructionSectionSpacing: CGFloat = 20
    static let backwordInstructionRowSpacing: CGFloat = 10
    static let backwordInstructionCellSize: CGFloat = 30
    static let backwordInstructionCellSpacing: CGFloat = 4
    static let backwordFreeLetterExampleSpacing: CGFloat = 16
    static let backwordFreeLetterExampleVerticalPadding: CGFloat = 8
    static let backwordFreeLetterCaptionSpacing: CGFloat = 8
    static let midwordInputCellSize: CGFloat = 56
    static let midwordCompletionCellSize: CGFloat = 44
    static let midwordInputCellSpacing: CGFloat = 7
    static let midwordBoardRowSpacing: CGFloat = 18
    static let midwordGameplayTopPadding: CGFloat = 8
    static let gameScrollFadeHeight: CGFloat = 32
    static let gameInstructionSectionSpacing: CGFloat = 18
    static let gameInstructionItemSpacing: CGFloat = 12
    static let gameInstructionRowSpacing: CGFloat = 10
    static let gameInstructionIconSize: CGFloat = 22
    static let midwordGuessCellSize: CGFloat = 38
    static let midwordBoardHistorySpacing: CGFloat = 16
    static let midwordGuessHeadingSpacing: CGFloat = 12
    static let midwordGuessHistorySpacing: CGFloat = 8
    static let midwordGuessCellSpacing: CGFloat = 6
    static let midwordCompletionCellSpacing: CGFloat = 8
    static let midwordCompletionCelebrationScale: CGFloat = 1.06
    static let decifrBoardMaxWidth: CGFloat = 464
    static let decifrPreferredCellSize: CGFloat = 68
    static let decifrInstructionCellSize: CGFloat = 34
    static let decifrCompletionTitleSize: CGFloat = 40
    static let decifrCompletionIssueSize: CGFloat = 14
    static let decifrCompletionIssueTracking: CGFloat = 3
    static let decifrCompletionCellSize: CGFloat = 44
    static let decifrCompletionCellSpacing: CGFloat = 8
    static let decifrLetterFontSize: CGFloat = 21
    static let decifrUnusedTileOpacity = 0.2
    static let decifrCapsuleWidth: CGFloat = 36
    static let decifrCapsuleHeight: CGFloat = 10
    static let decifrCapsuleCornerRadius: CGFloat = 3
    static let decifrWinningTileScale: CGFloat = 1.06
    static let decifrWinningTileLift: CGFloat = 6
    static let decifrWinningTileGlowRadius: CGFloat = 20

    var isiPad: Bool {
        sizeClass == .regular
    }

    var backwordLetterCellSize: CGFloat {
        AppLayout.decifrPreferredCellSize
    }

    var cardHeight: CGFloat {
        isiPad ? AppLayout.cardHeightLarge : AppLayout.cardHeightSmall
    }

    var homeHorizontalPadding: CGFloat {
        isiPad ? AppLayout.screenPaddingLarge : AppLayout.screenPadding
    }

    var iconSize: CGFloat {
        isiPad ? 54 : 30
    }

    var iconGlyphSize: CGFloat {
        isiPad ? 30 : 18
    }

    var iconTextSize: CGFloat {
        isiPad ? 20 : 16
    }
}
