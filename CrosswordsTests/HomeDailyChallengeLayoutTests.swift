import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Home daily challenge layout")
struct HomeDailyChallengeLayoutTests {
    @Test("The next-game button shares the Home palette and keeps its content centered in both appearances",
          arguments: DailyChallengeGame.allCases, [DynamicTypeSize.xSmall, .large, .accessibility5])
    func nextGameRowLayout(game: DailyChallengeGame, size: DynamicTypeSize) throws {
        for appearance in [ColorScheme.light, .dark] {
            try checkNextGameRowLayout(game: game, size: size, appearance: appearance, direction: .leftToRight)
        }
    }

    @Test("The white chevron follows the trailing edge in right-to-left layouts")
    func nextGameChevronRightToLeft() throws {
        try checkNextGameRowLayout(game: .anagram, size: .large, appearance: .light, direction: .rightToLeft)
    }

    @Test("Pro Crossword centers the white Play now label and trailing chevron like the daily buttons",
          arguments: [DynamicTypeSize.large, .accessibility5], [LayoutDirection.leftToRight, .rightToLeft])
    func finalCompletionProCrosswordPlayLayout(size: DynamicTypeSize, direction: LayoutDirection) throws {
        try checkPlayRowLayout(
            action: .proCrossword, background: Color.clear.modifier(ProCrosswordCardStyle()),
            size: size, appearance: .light, direction: direction
        )
    }

    private func checkNextGameRowLayout(
        game: DailyChallengeGame, size: DynamicTypeSize, appearance: ColorScheme, direction: LayoutDirection
    ) throws {
        try checkPlayRowLayout(
            action: .play(game),
            background: DailyHomeCardBackground(game: game)
                .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)),
            size: size, appearance: appearance, direction: direction
        )
    }

    private func checkPlayRowLayout(
        action: DailyCompletionAction, background: some View, size: DynamicTypeSize,
        appearance: ColorScheme, direction: LayoutDirection
    ) throws {
        let width: CGFloat = 280
        let scale: CGFloat = 2
        let button = DailyGameCompletionActions()
            .environment(\.dailyCompletionNavigation, DailyCompletionNavigation(actions: { [action] }, open: { _ in }))
            .environment(\.dynamicTypeSize, size)
            .environment(\.colorScheme, appearance)
            .environment(\.layoutDirection, direction)
        let renderer = ImageRenderer(content: button)
        renderer.proposedSize = ProposedViewSize(width: width, height: nil)
        renderer.scale = scale
        let buttonImage = try #require(renderer.cgImage)
        let buttonPixels = try rgbaPixels(buttonImage)
        #expect(CGFloat(buttonImage.width) / scale == width)
        #expect(CGFloat(buttonImage.height) / scale >= AppLayout.minimumTouchTarget)

        let label = Text("Play now")
        func measure(_ view: some View) -> CGSize {
            UIHostingController(rootView: view.environment(\.dynamicTypeSize, size))
                .sizeThatFits(in: CGSize(width: width, height: 1_000))
        }
        let labelHeight = measure(label.font(AppFont.caption())).height
        #expect(labelHeight < measure(label.font(AppFont.body())).height)
        let labelTop = buttonImage.height - Int((labelHeight + AppLayout.homeDailyCelebrationRowSpacing) * scale)
        let logoBottom = labelTop - Int(AppLayout.homeDailyCelebrationRowSpacing * scale)

        let backgroundRenderer = ImageRenderer(content: background
            .padding(.horizontal, AppLayout.screenPadding)
            .environment(\.colorScheme, appearance)
            .environment(\.layoutDirection, direction))
        backgroundRenderer.proposedSize = ProposedViewSize(width: width, height: CGFloat(buttonImage.height) / scale)
        backgroundRenderer.scale = scale
        let backgroundImage = try #require(backgroundRenderer.cgImage)
        let backgroundPixels = try rgbaPixels(backgroundImage)
        try #require(backgroundPixels.count == buttonPixels.count)

        let innerEdge = Int((AppLayout.screenPadding + AppLayout.dailyCompletionChevronInset) * scale)
        let laneWidth = Int(AppLayout.dailyCompletionChevronLaneWidth * scale)
        let contentInset = innerEdge + laneWidth
        let contentColumns = contentInset..<(buttonImage.width - contentInset)
        let trailingColumns = direction == .leftToRight
            ? contentColumns.upperBound..<(buttonImage.width - innerEdge)
            : innerEdge..<contentInset

        let logo = try inkBounds(in: buttonImage, columns: contentColumns, rows: 0..<logoBottom) { channels in
            channels.contains { abs(Int(buttonPixels[$0]) - Int(backgroundPixels[$0])) > 24 }
        }
        func isWhite(_ channels: Range<Int>) -> Bool {
            buttonPixels[channels].allSatisfy { $0 > 230 }
        }
        let caption = try inkBounds(in: buttonImage, columns: contentColumns, rows: labelTop..<buttonImage.height, matching: isWhite)
        let chevron = try inkBounds(in: buttonImage, columns: trailingColumns, rows: 0..<buttonImage.height, matching: isWhite)

        #expect(abs(logo.midX / scale - width / 2) <= 4)
        #expect(abs(caption.midX / scale - width / 2) <= 4)
        #expect(abs(chevron.midY - CGFloat(buttonImage.height) / 2) <= scale)
        #expect(chevron.height < 12 * scale)

        // Sample away from the chevron and its shadow.
        let y = buttonImage.height / 4
        for x in [innerEdge - 2, buttonImage.width - innerEdge + 1] {
            let offset = (y * buttonImage.width + x) * 4
            #expect(buttonPixels[offset..<(offset + 4)] == backgroundPixels[offset..<(offset + 4)])
        }
    }

    private func inkBounds(
        in image: CGImage, columns: Range<Int>, rows: Range<Int>, matching matches: (Range<Int>) -> Bool
    ) throws -> CGRect {
        var bounds = CGRect.null
        for y in rows {
            for x in columns {
                let offset = (y * image.width + x) * 4
                if matches(offset..<(offset + 3)) {
                    bounds = bounds.union(CGRect(x: x, y: y, width: 1, height: 1))
                }
            }
        }
        try #require(!bounds.isNull)
        return bounds
    }

    @Test("Completion artwork is larger than the compact lineup artwork for each game",
          arguments: DailyChallengeGame.allCases)
    func completionArtworkSize(game: DailyChallengeGame) {
        func measure(_ style: HomeDailyChallengeCelebrationLogo.Style) -> CGSize {
            let logo = HomeDailyChallengeCelebrationLogo(game: game, style: style)
                .environment(\.dynamicTypeSize, .large)
            return UIHostingController(rootView: logo).sizeThatFits(in: CGSize(width: 320, height: 200))
        }
        let compact = measure(.compact)
        let completion = measure(.completion)
        #expect(completion.width > compact.width)
        #expect(completion.height > compact.height)
    }

    @Test("Quick Crossword uses smaller completion lettering than Anagram")
    func crosswordCompletionTitleSize() {
        let width: CGFloat = 360
        func measure(_ game: DailyChallengeGame) -> CGSize {
            let logo = HomeDailyChallengeCelebrationLogo(game: game, style: .completion)
                .environment(\.dynamicTypeSize, .large)
            return UIHostingController(rootView: logo).sizeThatFits(in: CGSize(width: width, height: 200))
        }

        #expect(measure(.crossword).height < measure(.anagram).height)
    }

    @Test("Archive and Pro Crossword use the same spacing as the completion sheet",
          arguments: [CGFloat(280), 360], [DynamicTypeSize.large, .accessibility5])
    func finalCompletionActionsLayout(width: CGFloat, size: DynamicTypeSize) {
        let proposal = CGSize(width: width, height: 1_000)
        func measure(_ actions: [DailyCompletionAction]) -> CGSize {
            let view = DailyGameCompletionActions()
                .environment(\.dailyCompletionNavigation, DailyCompletionNavigation(actions: { actions }, open: { _ in }))
                .environment(\.dynamicTypeSize, size)
                .environment(\.horizontalSizeClass, .compact)
            return UIHostingController(rootView: view).sizeThatFits(in: proposal)
        }

        let archive = measure([.archive])
        let pro = measure([.proCrossword])
        let both = measure([.archive, .proCrossword])
        #expect(archive.height >= AppLayout.minimumTouchTarget)
        #expect(pro.height >= AppLayout.minimumTouchTarget)
        if size == .large {
            #expect(pro.height < AppLayout.cardHeightSmall)
        }
        #expect(both.width == proposal.width)
        #expect(abs(both.height - archive.height - pro.height - AppLayout.dailyCompletionCardSpacing) <= 1)
    }

    @Test("Archive and Pro Crossword have the same white chevron size and trailing inset",
          arguments: [DynamicTypeSize.large, .accessibility5], [LayoutDirection.leftToRight, .rightToLeft])
    func finalCompletionChevronsMatch(size: DynamicTypeSize, direction: LayoutDirection) throws {
        let scale: CGFloat = 3
        let edge = Int((AppLayout.screenPadding + AppLayout.dailyCompletionChevronInset) * scale)
        let lane = Int(AppLayout.dailyCompletionChevronLaneWidth * scale)
        func chevronBounds(_ action: DailyCompletionAction) throws -> CGRect {
            let button = DailyGameCompletionActions()
                .environment(\.dailyCompletionNavigation, DailyCompletionNavigation(actions: { [action] }, open: { _ in }))
                .environment(\.colorScheme, .dark)
                .environment(\.dynamicTypeSize, size)
                .environment(\.layoutDirection, direction)
            let renderer = ImageRenderer(content: button)
            renderer.proposedSize = ProposedViewSize(width: 280, height: nil)
            renderer.scale = scale
            let image = try #require(renderer.cgImage)
            let pixels = try rgbaPixels(image)
            let columns = direction == .leftToRight ? (image.width - edge - lane)..<(image.width - edge) : edge..<(edge + lane)
            let bounds = try inkBounds(in: image, columns: columns, rows: 0..<image.height) { channels in
                pixels[channels].allSatisfy { $0 > 230 }
            }
            #expect(abs(bounds.midY - CGFloat(image.height) / 2) <= scale)
            return bounds
        }

        let archive = try chevronBounds(.archive)
        let pro = try chevronBounds(.proCrossword)
        #expect(abs(archive.midX - pro.midX) <= 1)
        #expect(abs(archive.width - pro.width) <= 1)
        #expect(abs(archive.height - pro.height) <= 1)
    }

    @Test("Completion Archive uses the compact Home icon and announces its new subtitle")
    func finalCompletionArchiveContent() {
        let content = AdFreeExperienceButtonContent.completionArchive
        #expect(content.isArchiveCard)
        #expect(content.systemImage == AdFreeExperienceButtonContent.home.systemImage)
        #expect(content.subtitle == nil)
        #expect(content.accessibilityLabel == "ARCHIVE, Play past puzzles for all 5 games")
    }

    @Test("The completion Archive grows to fit the subtitle at accessibility text sizes")
    func finalCompletionArchiveWraps() {
        func measure(_ size: DynamicTypeSize) -> CGSize {
            let button = AdFreeExperienceButton(content: .completionArchive, action: {})
                .environment(\.dynamicTypeSize, size)
            return UIHostingController(rootView: button).sizeThatFits(in: CGSize(width: 240, height: 1_000))
        }

        let normal = measure(.large)
        let accessible = measure(.accessibility5)
        #expect(normal.width == 240)
        #expect(accessible.width == 240)
        #expect(accessible.height > normal.height)
    }

    @Test("The completion Archive has a blue outline in Light and Dark Mode",
          arguments: [ColorScheme.light, .dark])
    func finalCompletionArchiveBorder(appearance: ColorScheme) throws {
        let completion = DailyGameCompletionActions()
            .environment(\.dailyCompletionNavigation, DailyCompletionNavigation(actions: { [.archive] }, open: { _ in }))
            .environment(\.colorScheme, appearance)
            .environment(\.dynamicTypeSize, .large)
        let scale: CGFloat = 3
        let renderer = ImageRenderer(content: completion)
        renderer.proposedSize = ProposedViewSize(width: 280, height: nil)
        renderer.scale = scale
        let image = try #require(renderer.cgImage)
        let pixels = try rgbaPixels(image)
        let x = Int(AppLayout.screenPadding * scale) + 1
        let border = (image.height / 2 * image.width + x) * 4
        let surface = border + Int(4 * scale) * 4
        #expect(pixels[border + 3] == 255)
        #expect(Int(pixels[border + 2]) - Int(pixels[border]) > 75)
        #expect(abs(Int(pixels[surface + 2]) - Int(pixels[surface])) < 30)
    }

    @Test("Pro Crossword keeps its dark surface and gold border in both appearances",
          arguments: [ColorScheme.light, .dark])
    func finalCompletionProCrosswordPalette(appearance: ColorScheme) throws {
        let action = DailyGameCompletionActions()
            .environment(\.dailyCompletionNavigation, DailyCompletionNavigation(actions: { [.proCrossword] }, open: { _ in }))
            .environment(\.colorScheme, appearance)
            .environment(\.dynamicTypeSize, .large)
        let scale: CGFloat = 3
        let renderer = ImageRenderer(content: action)
        renderer.proposedSize = ProposedViewSize(width: 280, height: nil)
        renderer.scale = scale
        let image = try #require(renderer.cgImage)
        let pixels = try rgbaPixels(image)
        let edgeX = Int(AppLayout.screenPadding * scale)
        let rowStart = image.height / 2 * image.width * 4
        let surface = rowStart + (edgeX + Int(4 * scale)) * 4
        #expect(pixels[surface..<(surface + 3)].allSatisfy { (10...65).contains($0) })
        #expect(pixels[surface + 3] == 255)

        let border = (edgeX - 2...edgeX + 2).map { rowStart + $0 * 4 }
        #expect(border.contains { offset in
            pixels[offset] > 130 && pixels[offset + 1] > 65 && pixels[offset + 2] < pixels[offset + 1]
        })
    }

    @Test("Quick Crossword markers fill with the card gradient as progress advances",
          arguments: [ColorScheme.light, .dark], [DailyChallengeGameProgress.State.inProgress, .finished(won: true)])
    func crosswordMarkerPalette(appearance: ColorScheme, state: DailyChallengeGameProgress.State) throws {
        let progress = DailyChallengeGameProgress(game: .crossword, state: state, fillFraction: 0.5)
        let renderer = ImageRenderer(content: HomeDailyChallengeMarker(progress: progress, width: 80)
            .environment(\.colorScheme, appearance)
            .environment(\.dynamicTypeSize, .large))
        renderer.scale = 2
        let image = try #require(renderer.cgImage)
        let pixels = try rgbaPixels(image)
        let fillWidth = progress.isFinished ? image.width : image.width / 2
        func sample(_ x: Int) -> [Int] {
            let offset = (image.height / 2 * image.width + x) * 4
            return pixels[offset..<(offset + 4)].map(Int.init)
        }
        let start = sample(4)
        let end = sample(fillWidth - 5)
        #expect(start[0] > start[2])
        #expect(end[0] > start[0] + 80)
        #expect(end[0] > end[2] * 2)
        if !progress.isFinished {
            #expect(sample(image.width * 3 / 4)[3] == 0)
        }
    }

    @Test("Profile rows fit narrow widths and reserve the same space throughout the reveal",
          arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility1, .accessibility5])
    func profileRowAdaptsToTextSize(size: DynamicTypeSize) {
        let progress = DailyChallengeGameProgress(game: .crossword, state: .inProgress, fillFraction: 0.4,
                                                  earnedPoints: 2)
        let proposal = CGSize(width: 244, height: 1_000)
        let sizes = HomeDailyChallengeCelebrationRow.RevealPhase.allCases.map { phase in
            let row = HomeDailyChallengeCelebrationRow(progress: progress, profilePhase: phase)
            #expect(row.accessibilityDescription == "Quick Crossword: In progress, 2 of 5 points")
            return UIHostingController(rootView: row.environment(\.dynamicTypeSize, size)).sizeThatFits(in: proposal)
        }

        #expect(sizes.dropFirst().allSatisfy { sizes.first == $0 })
        #expect(sizes.allSatisfy { $0.width <= proposal.width + 0.5 })
        if size == .large {
            let guide = HomeDailyChallengeCelebrationRow(game: .crossword, guidePhase: .points)
                .environment(\.dynamicTypeSize, size)
            let guideHeight = UIHostingController(rootView: guide).sizeThatFits(in: proposal).height
            #expect(sizes.allSatisfy { $0.height < guideHeight })
        }
    }

    @Test("Stacked profile rows add top padding above the game title",
          arguments: [DynamicTypeSize.accessibility1, .accessibility5])
    func profileLogoHasTopPadding(size: DynamicTypeSize) throws {
        let progress = DailyChallengeGameProgress(game: .crossword, state: .notStarted)
        let width: CGFloat = 260
        let scale: CGFloat = 2

        func firstOpaqueRow(_ view: some View, width: CGFloat) throws -> CGFloat {
            let renderer = ImageRenderer(content: view.environment(\.dynamicTypeSize, size))
            renderer.proposedSize = ProposedViewSize(width: width, height: nil)
            renderer.scale = scale
            let image = try #require(renderer.cgImage)
            let pixels = try rgbaPixels(image)
            let firstOpaquePixel = try #require(stride(from: 3, to: pixels.count, by: 4).first { pixels[$0] > 128 })
            return CGFloat(firstOpaquePixel / (image.width * 4)) / scale
        }

        let rowTop = try firstOpaqueRow(HomeDailyChallengeCelebrationRow(progress: progress, profilePhase: .points),
                                        width: width)
        let titleTop = try firstOpaqueRow(HomeDailyChallengeCelebrationLogo(game: .crossword, compact: true),
                                          width: width - 2 * AppLayout.profileDailyRowHorizontalPadding)
        let expected = AppLayout.profileDailyRowVerticalPadding + AppLayout.profileDailyAccessibilityLogoTopPadding
        #expect(abs((rowTop - titleTop) - expected) <= 1)
    }

    @Test("The profile progress capsule moves below the revealed score and stays visible",
          arguments: [DailyChallengeGameProgress.State.inProgress, .finished(won: false)])
    func profileMarkerMovesBelowScore(state: DailyChallengeGameProgress.State) throws {
        let empty = DailyChallengeGameProgress(game: .anagram, state: .notStarted)
        let played = DailyChallengeGameProgress(game: .anagram, state: state, fillFraction: 0.4)
        func render(_ progress: DailyChallengeGameProgress, phase: HomeDailyChallengeCelebrationRow.RevealPhase) throws -> CGImage {
            let row = HomeDailyChallengeCelebrationRow(progress: progress, profilePhase: phase)
                .environment(\.colorScheme, .dark)
                .environment(\.dynamicTypeSize, .large)
            let renderer = ImageRenderer(content: row)
            renderer.proposedSize = ProposedViewSize(width: 244, height: nil)
            renderer.scale = 2
            return try #require(renderer.cgImage)
        }

        func changedRows(at phase: HomeDailyChallengeCelebrationRow.RevealPhase) throws -> [Int] {
            let emptyImage = try render(empty, phase: phase)
            let playedImage = try render(played, phase: phase)
            try #require(emptyImage.width == playedImage.width && emptyImage.height == playedImage.height)
            let emptyPixels = try rgbaPixels(emptyImage)
            let playedPixels = try rgbaPixels(playedImage)
            return emptyPixels.indices.compactMap { index in
                emptyPixels[index] == playedPixels[index] ? nil : index / (4 * playedImage.width)
            }
        }

        // Both rows have zero points, so the capsule is the only difference.
        #expect(try changedRows(at: .marker).isEmpty)
        let filled = try changedRows(at: .filled)
        let settled = try changedRows(at: .points)
        let filledTop = try #require(filled.min())
        let settledTop = try #require(settled.min())
        #expect(settledTop > filledTop)
    }

    @Test("Every progress state uses the same wide rounded rectangular marker",
          arguments: [DailyChallengeGameProgress.State.notStarted, .inProgress,
                      .finished(won: true), .finished(won: false)])
    func rectangularMarker(state: DailyChallengeGameProgress.State) {
        let progress = DailyChallengeGameProgress(game: .crossword, state: state, fillFraction: 0.5)
        let marker = HomeDailyChallengeMarker(progress: progress)
            .environment(\.dynamicTypeSize, .large)
            .environment(\._accessibilityReduceMotion, true)
        let measured = UIHostingController(rootView: marker)
            .sizeThatFits(in: CGSize(width: 280, height: 1_000))

        #expect(measured.width > measured.height)
        #expect(abs(measured.width - AppLayout.homeDailyMarkerWidth) < 0.5)
        #expect(abs(measured.height - AppLayout.homeDailyMarkerHeight) < 0.5)
    }

    @Test("An unfinished crossword marker leaves a visible gap even with one answer left")
    func crosswordMarkerGap() {
        let width = AppLayout.homeDailyMarkerWidth
        let gap = AppLayout.homeDailyMarkerMinimumUnfilledWidth
        let fill = HomeDailyChallengeMarker.partialFillWidth(
            availableWidth: width, fraction: 17.0 / 18.0, minimumUnfilledWidth: gap
        )
        #expect(width - fill >= gap)
        #expect(fill > 0)
        #expect(HomeDailyChallengeMarker.partialFillWidth(
            availableWidth: width, fraction: 1, minimumUnfilledWidth: gap
        ) < width)
    }

    @Test("Default text shares one existing label row")
    func compactRow() {
        let host = UIHostingController(rootView: row(tier: "NOVICE", size: .large))
        let measured = host.sizeThatFits(in: CGSize(width: 350, height: 1_000))
        #expect(measured.width <= 350)
        #expect(measured.height <= 20.5)
    }

    @Test("A long tier falls back to multiple lines rather than colliding with the summary")
    func longTierWraps() {
        let host = UIHostingController(rootView: row(tier: "GRANDMASTER WORDSMITH", size: .large))
        let measured = host.sizeThatFits(in: CGSize(width: 220, height: 1_000))
        #expect(measured.width <= 220.5)
        #expect(measured.height > 20)
    }

    @Test("Long tier names and accessibility text fit narrow widths",
          arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility1, .accessibility5])
    func wrapping(size: DynamicTypeSize) {
        let width: CGFloat = 280
        let host = UIHostingController(rootView: row(tier: "GRANDMASTER", size: size))
        let measured = host.sizeThatFits(in: CGSize(width: width, height: 1_000))
        #expect(measured.width <= width + 0.5)
        #expect(measured.height >= 20)
        if size.isAccessibilitySize { #expect(measured.height > 20) }
    }

    @Test("Completion outlines leave both natural and shared card dimensions unchanged",
          arguments: [false, true])
    func cardMeasurements(sharedHeight: Bool) {
        let entry = DailyChallengeFixtures.snapshot(finished: 4)[.backword]
        let card = HomeGameCardContent(minimumHeight: AppLayout.cardHeightSmall) {
            Text("BACKWORD").font(AppFont.header(24))
        } details: {
            Text("3 guesses").font(AppFont.caption())
        }
        .environment(\.homeCardFillsProposedHeight, sharedHeight)
        let proposal = CGSize(width: 280, height: sharedHeight ? 220 : 1_000)
        let original = UIHostingController(rootView: card).sizeThatFits(in: proposal)
        let highlighted = UIHostingController(rootView: card.modifier(HomeDailyChallengeCardHighlight(progress: entry)))
            .sizeThatFits(in: proposal)
        #expect(original == highlighted)
    }

    @Test("The finished summary fits in either appearance with reduced motion",
          arguments: [ColorScheme.light, .dark])
    func reducedMotion(colorScheme: ColorScheme) {
        let summary = HomeDailyChallengeSummary(snapshot: DailyChallengeFixtures.snapshot(finished: 4), celebrationID: 1)
            .environment(\.colorScheme, colorScheme)
            .environment(\._accessibilityReduceMotion, true)
        let measured = UIHostingController(rootView: summary).sizeThatFits(in: CGSize(width: 280, height: 1_000))
        #expect(measured.width <= 280)
        #expect(measured.height > 0)
    }

    private func row(tier: String, size: DynamicTypeSize) -> some View {
        HomeDailyChallengeRatingRow(snapshot: DailyChallengeFixtures.snapshot(finished: 2)) {
            Text(tier).font(AppFont.clueLabel(10)).tracking(1.5)
        }
        .frame(minHeight: 20)
        .environment(\.dynamicTypeSize, size)
    }

    @Test("Celebration rows reserve the same space before and after revealing scores",
          arguments: DailyChallengeGame.allCases)
    func celebrationRowMeasurements(game: DailyChallengeGame) {
        let progress = DailyChallengeFixtures.snapshot(finished: 4)[game]
        let hidden = HomeDailyChallengeCelebrationRow(progress: progress, showsGame: false, showsPoints: false)
        let visible = HomeDailyChallengeCelebrationRow(progress: progress, showsGame: true, showsPoints: true)
        let proposal = CGSize(width: 280, height: 1_000)
        let initial = UIHostingController(rootView: hidden).sizeThatFits(in: proposal)
        let final = UIHostingController(rootView: visible).sizeThatFits(in: proposal)
        #expect(initial == final)
        #expect(final.width <= 280.5)
    }

    @Test("Guide rows keep the celebration score layout throughout the reveal and announce the maximum",
          arguments: DailyChallengeGame.allCases, [DynamicTypeSize.large, .accessibility3])
    func guideRowMeasurements(game: DailyChallengeGame, textSize: DynamicTypeSize) {
        let proposal = CGSize(width: 280, height: 1_000)
        let progress = DailyChallengeFixtures.snapshot(finished: 4)[game]
        let celebration = HomeDailyChallengeCelebrationRow(progress: progress, showsGame: true, showsPoints: true)
            .environment(\.dynamicTypeSize, textSize)
        let celebrationSize = UIHostingController(rootView: celebration).sizeThatFits(in: proposal)

        for phase in HomeDailyChallengeCelebrationRow.RevealPhase.allCases {
            let row = HomeDailyChallengeCelebrationRow(game: game, guidePhase: phase)
            let measured = UIHostingController(rootView: row.environment(\.dynamicTypeSize, textSize))
                .sizeThatFits(in: proposal)
            #expect(measured == celebrationSize)
            #expect(measured.width <= 280.5)
            #expect(row.accessibilityDescription == "\(game.displayName), up to 5 points")
        }
    }

    @Test("The guide fills a double-width capsule and ends on the standard maximum-points score")
    func guideRowArtwork() throws {
        let game = DailyChallengeGame.anagram
        let maximum = DailyChallengeSnapshot.maximumPointsPerGame
        let progress = DailyChallengeGameProgress(game: game, state: .finished(won: true), earnedPoints: maximum)
        let scale: CGFloat = 2
        func render(_ row: HomeDailyChallengeCelebrationRow) throws -> CGImage {
            let renderer = ImageRenderer(content: row
                .environment(\.colorScheme, .dark)
                .environment(\.dynamicTypeSize, .large))
            renderer.proposedSize = ProposedViewSize(width: 280, height: nil)
            renderer.scale = scale
            return try #require(renderer.cgImage)
        }

        let outlineImage = try render(HomeDailyChallengeCelebrationRow(game: game, guidePhase: .marker))
        let filledImage = try render(HomeDailyChallengeCelebrationRow(game: game, guidePhase: .filled))
        try #require(outlineImage.width == filledImage.width && outlineImage.height == filledImage.height)
        let outline = try rgbaPixels(outlineImage)
        let filled = try rgbaPixels(filledImage)
        let changedColumns = Set(outline.indices.compactMap { index in
            outline[index] == filled[index] ? nil : (index / 4) % filledImage.width
        })
        let fillWidth = CGFloat(changedColumns.count) / scale
        #expect(abs(fillWidth - AppLayout.homeDailyMarkerWidth * 2) <= 1)

        let final = try rgbaPixels(render(HomeDailyChallengeCelebrationRow(game: game, guidePhase: .points)))
        let celebration = try rgbaPixels(render(HomeDailyChallengeCelebrationRow(
            progress: progress, showsGame: true, showsPoints: true
        )))
        #expect(filled != final)
        #expect(final == celebration)
    }

    @Test("The rating example fits the points total, track and label in three rows at every tier",
          arguments: [DynamicTypeSize.large, .accessibility3], [0.1, 0.3, 0.6, 0.8, 1.0])
    func guideRatingHeight(textSize: DynamicTypeSize, progress: Double) {
        let proposal = CGSize(width: 280, height: 1_000)
        let example = DailyIntervlsRatingExample(fraction: progress, isPro: false)

        func measure(_ view: some View) -> CGSize {
            UIHostingController(rootView: view.environment(\.dynamicTypeSize, textSize)).sizeThatFits(in: proposal)
        }

        let demo = measure(DailyIntervlsRatingDemoView(progress: progress, isPro: false))
        let total = measure(Text("\(example.points) / \(example.maximumPoints) pts")
            .font(AppFont.statNumber(AppLayout.dailyIntervlsGuidePointsSize))
            .lineLimit(1))
        let tier = measure(RatingBarTierLabel(tier: example.tier))
        let trackStyle = RatingProgressTrack.Style.detailed(markerColor: example.tier.color, pulses: false,
                                                            markerAnimationDelay: 0)
        let expectedHeight = total.height + trackStyle.height + tier.height + AppLayout.homeDailyCelebrationRowSpacing * 2

        #expect(demo.width <= proposal.width)
        #expect(abs(demo.height - expectedHeight) < 1)
    }

    @Test("The text-only celebration fits narrow and short screens in both appearances",
          arguments: [DynamicTypeSize.large, .accessibility3, .accessibility5],
                     [ColorScheme.light, .dark])
    func celebrationViewport(size: DynamicTypeSize, colorScheme: ColorScheme) {
        let card = HomeDailyChallengeCelebration(snapshot: DailyChallengeFixtures.snapshot(finished: 4), dismiss: {}, openArchive: {})
            .environment(\.dynamicTypeSize, size)
            .environment(\.colorScheme, colorScheme)
            .environment(\._accessibilityReduceMotion, true)
        let measured = UIHostingController(rootView: card).sizeThatFits(in: CGSize(width: 320, height: 568))
        #expect(measured.width <= 320.5)
        #expect(measured.height <= 568.5)
    }

    @Test("Both celebration actions fit narrow cards and grow with accessibility text",
          arguments: [DynamicTypeSize.large, .accessibility3, .accessibility5])
    func celebrationActionsFit(size: DynamicTypeSize) {
        let card = HomeDailyChallengeCelebration(
            snapshot: DailyChallengeFixtures.snapshot(finished: 4), dismiss: {}, openArchive: {}
        )
        let actions = card.actions.environment(\.dynamicTypeSize, size)
        let measured = UIHostingController(rootView: actions)
            .sizeThatFits(in: CGSize(width: 220, height: 10_000))
        #expect(measured.width <= 220.5)
        #expect(measured.height >= 2 * AppLayout.minimumTouchTarget
                + AppLayout.homeDailyCelebrationRowSpacing)
        let label = Text("Explore the archive").font(AppFont.clueLabel())
            .environment(\.dynamicTypeSize, size)
        let labelSize = UIHostingController(rootView: label)
            .sizeThatFits(in: CGSize(width: 220, height: 10_000))
        #expect(measured.height >= labelSize.height + 2 * AppLayout.homeDailyCelebrationPadding
                + AppLayout.minimumTouchTarget + AppLayout.homeDailyCelebrationRowSpacing)
    }

    @Test("Quick Crossword lettering moves from charcoal to coral across the glyphs",
          arguments: [ColorScheme.light, .dark])
    func crosswordTitleGradient(appearance: ColorScheme) throws {
        let title = HomeDailyChallengeCelebrationLogo(game: .crossword)
            .environment(\.colorScheme, appearance)
        let renderer = ImageRenderer(content: title)
        renderer.scale = 3
        let image = try #require(renderer.cgImage)
        let pixels = try rgbaPixels(image)

        func averageRed(in columns: Range<Int>) throws -> Int {
            let ink = columns.flatMap { x in
                (0..<image.height).compactMap { y -> Int? in
                    let offset = (y * image.width + x) * 4
                    return pixels[offset + 3] > 245 ? Int(pixels[offset]) : nil
                }
            }
            try #require(!ink.isEmpty)
            return ink.reduce(0, +) / ink.count
        }

        let leading = try averageRed(in: 0..<image.width / 4)
        let trailing = try averageRed(in: (image.width * 3 / 4)..<image.width)
        #expect(trailing > leading + 40)
    }

    @Test("Celebration text titles render as one line at narrow widths and every text size",
          arguments: DynamicTypeSize.allCases, [CGFloat(120), CGFloat(204)])
    func celebrationTitlesStayOnOneLine(size: DynamicTypeSize, width: CGFloat) throws {
        for game in [DailyChallengeGame.crossword, .anagram] {
            let title = HomeDailyChallengeCelebrationLogo(game: game)
                .environment(\.dynamicTypeSize, size)
            let renderer = ImageRenderer(content: title)
            renderer.proposedSize = ProposedViewSize(width: width, height: nil)
            renderer.scale = 2
            let image = try #require(renderer.cgImage)
            let pixels = try rgbaPixels(image)
            var lines = 0
            var previousRowHasInk = false
            for y in 0..<image.height {
                let rowHasInk = (0..<image.width).contains { x in
                    pixels[(y * image.width + x) * 4 + 3] > 0
                }
                if rowHasInk && !previousRowHasInk { lines += 1 }
                previousRowHasInk = rowHasInk
            }
            #expect(lines == 1, "\(game.displayName) must render as a single line")
            #expect(CGFloat(image.width) / renderer.scale <= width + 0.5)
        }
    }

    @Test("Backword and Midword reserve matching logo heights in both themes",
          arguments: DynamicTypeSize.allCases)
    func celebrationLogoArtwork(size: DynamicTypeSize) throws {
        for scheme in [ColorScheme.light, .dark] {
            var heights: [CGFloat] = []
            for game in [DailyChallengeGame.backword, .midword] {
                let logo = HomeDailyChallengeCelebrationLogo(game: game)
                    .environment(\.colorScheme, scheme)
                    .environment(\.dynamicTypeSize, size)
                let renderer = ImageRenderer(content: logo)
                renderer.scale = 2
                let image = try #require(renderer.cgImage)
                heights.append(CGFloat(image.height) / renderer.scale)
                #expect(!(try artworkBounds(image)).isNull)
            }
            #expect(abs(heights[0] - heights[1]) <= 1)
        }
    }

    @Test("Midword retains all source artwork across Dynamic Type and display scales",
          arguments: DynamicTypeSize.allCases, [CGFloat(2), CGFloat(3)])
    func midwordArtworkDoesNotClip(size: DynamicTypeSize, displayScale: CGFloat) throws {
        for scheme in [ColorScheme.light, .dark] {
            let logo = HomeDailyChallengeCelebrationLogo(game: .midword)
                .environment(\.colorScheme, scheme)
                .environment(\.dynamicTypeSize, size)
                .environment(\.displayScale, displayScale)
            // Use the same scale and pixel placement for both renders so
            // resampling cannot look like missing artwork.
            let reference = FullMidwordArtwork()
                .environment(\.colorScheme, scheme)
                .environment(\.dynamicTypeSize, size)
                .environment(\.displayScale, displayScale)
            let originalRenderer = ImageRenderer(content: reference.padding(AppLayout.homeDailyCelebrationPadding))
            let logoRenderer = ImageRenderer(content: logo.padding(AppLayout.homeDailyCelebrationPadding))
            originalRenderer.scale = displayScale
            logoRenderer.scale = displayScale
            let original = try #require(originalRenderer.cgImage)
            let rendered = try #require(logoRenderer.cgImage)
            let originalInk = try alphaCoverage(original)
            let renderedInk = try alphaCoverage(rendered)
            #expect(originalInk > 0)
            // Allow subpixel resampling, but not cropped letters.
            #expect(abs(renderedInk - originalInk) / originalInk < 0.0025)
        }
    }

    private struct FullMidwordArtwork: View {
        @Environment(\.colorScheme) private var colorScheme
        @ScaledMetric private var height = AppLayout.homeDailyCelebrationLogoHeight

        var body: some View {
            let canvas = AppLayout.homeDailyCelebrationMidwordCanvasSize
            let bounds = AppLayout.homeDailyCelebrationMidwordArtworkBounds
            let scale = height / bounds.height
            Color.clear
                .frame(width: bounds.width * scale, height: height)
                .overlay(alignment: .topLeading) {
                    Image("MidwordLogo")
                        .renderingMode(colorScheme == .dark ? .template : .original)
                        .resizable()
                        .frame(width: canvas.width * scale, height: canvas.height * scale)
                        .offset(x: -bounds.minX * scale, y: -bounds.minY * scale)
                        .foregroundStyle(AppGradient.midwordLogo)
                }
        }
    }

    private func rgbaPixels(_ image: CGImage) throws -> [UInt8] {
        let width = image.width
        let height = image.height
        var pixels = [UInt8](repeating: 0, count: width * height * 4)
        try pixels.withUnsafeMutableBytes { buffer in
            let context = try #require(CGContext(
                data: buffer.baseAddress, width: width, height: height,
                bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
            ))
            context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height)))
        }
        return pixels
    }

    private func alphaCoverage(_ image: CGImage) throws -> Double {
        let pixels = try rgbaPixels(image)
        return stride(from: 3, to: pixels.count, by: 4).reduce(0) { $0 + Double(pixels[$1]) }
    }

    private func artworkBounds(_ image: CGImage) throws -> CGRect {
        let width = image.width
        let height = image.height
        let pixels = try rgbaPixels(image)
        var bounds = CGRect.null
        for y in 0..<height {
            for x in 0..<width where pixels[(y * width + x) * 4 + 3] > 0 {
                bounds = bounds.union(CGRect(x: CGFloat(x), y: CGFloat(y), width: 1, height: 1))
            }
        }
        #expect(!bounds.isNull)
        return bounds
    }
}
