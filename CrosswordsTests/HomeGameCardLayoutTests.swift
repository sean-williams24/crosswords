import CoreGraphics
import SwiftUI
import Testing
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif
@testable import Backword

@Suite("Home card identity alignment")
struct HomeGameCardLayoutTests {
    @MainActor
    @Test("Home completion badges use the card foreground for successful statuses",
          arguments: [PuzzleStatus.completedOnTime, .completedLate, .wonBackword(3), .wonBackwordOnTime(3)])
    func completionBadgeColors(status: PuzzleStatus) {
        for foreground in [Color.appTextPrimary, .decifrOnRightPlace] {
            let badge = StatusLabelView(status: status, completionColor: foreground)

            #expect(status.icon == "checkmark.circle.fill")
            #expect(badge.labelForeground == foreground)
            #expect(badge.badgeBackground == foreground.opacity(0.12))
        }

        let archiveBadge = StatusLabelView(status: status)
        #expect(archiveBadge.labelForeground == status.color)
        #expect(archiveBadge.badgeBackground == status.backgroundColor)
    }

    @MainActor
    @Test("Every Home status matches the streak background and follows the app foreground",
          arguments: [PuzzleStatus.notStarted, .inProgress, .completedOnTime, .completedLate,
                      .wonBackword(3), .wonBackwordOnTime(3), .failedBackword, .gaveUp],
          [ColorScheme.light, .dark])
    func homeBadgeForeground(status: PuzzleStatus, scheme: ColorScheme) {
        let foreground = Color.homeCardBadgeForeground(for: scheme)
        for tint in [Color.appTextPrimary, .decifrOnRightPlace, .anagramOnOrange, .midwordHomeCardForeground] {
            let streak = StreakButton(streak: 2, backgroundTint: tint)
            let home = StatusLabelView(status: status, backgroundTint: tint,
                                       completionColor: .decifrOnRightPlace, foregroundOverride: foreground)

            #expect(home.labelForeground == foreground)
            #expect(home.iconForeground == foreground)
            #expect(home.badgeBackground == streak.badgeBackground)
        }
    }

    @MainActor
    @Test("Unfinished home badges keep their status styling")
    func unfinishedBadgeColors() {
        let status = PuzzleStatus.inProgress
        let badge = StatusLabelView(status: status, completionColor: .appTextPrimary)

        #expect(badge.labelForeground == status.color)
        #expect(badge.badgeBackground == status.backgroundColor)
    }

    @MainActor
    @Test("Horizontal cards align the streak above the bottom status at the leading edge")
    func enhancedCardAlignment() {
        #if canImport(UIKit)
        let title = UIView()
        let issue = UIView()
        let status = UIView()
        let streak = UIView()
        let card = HomeGamePreviewCard(game: .quickCrossword, minimumHeight: AppLayout.cardHeightSmall) {
            CardRegionMarker(view: title).frame(width: 80, height: 30)
        } issue: {
            CardRegionMarker(view: issue).frame(width: 28, height: 16)
        } status: {
            CardRegionMarker(view: status).frame(width: 40, height: 24)
        } streak: {
            CardRegionMarker(view: streak).frame(width: 28, height: 24)
        }
        .environment(\.dynamicTypeSize, .large)
        .frame(width: 350)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 350, height: 10_000))
        let frames = withLaidOutHostingController(host, size: size) {
            [title, issue, status, streak].map { $0.convert($0.bounds, to: host.view) }
        }

        #expect(size.height == AppLayout.cardHeightSmall)
        #expect(abs(frames[0].minX - frames[1].minX) < 0.5)
        #expect(abs(frames[1].minY - frames[0].maxY - 10) < 0.5)
        #expect(abs(frames[2].minX - frames[3].minX) < 0.5)
        #expect(abs(frames[2].minY - frames[3].maxY - AppLayout.homeCardBadgeSpacing) < 0.5)
        #expect(abs(frames[2].maxY - (size.height - AnagramHomeCardLayout.verticalPadding)) < 1)
        #endif
    }

    @MainActor
    @Test("Streak-to-status gaps stay equal with scores, dimensions and narrow footers",
          arguments: HomeGamesLayout.Game.allCases, [nil, 5] as [Int?])
    func badgeSpacing(game: HomeGamesLayout.Game, score: Int?) throws {
        for width: CGFloat in [180, 350] {
            for textSize in [DynamicTypeSize.large, .xxxLarge] {
                let card = HomeGamePreviewCard(game: game, minimumHeight: AppLayout.cardHeightSmall, score: score) {
                    Color.clear.frame(width: 40, height: 30)
                } issue: {
                    Color.clear.frame(width: 28, height: 16)
                } status: {
                    Color.blue.frame(width: 40, height: 24)
                } streak: {
                    Color.red.frame(width: 28, height: 24)
                }
                .environment(\.dynamicTypeSize, textSize)
                .frame(width: width)

                let renderer = ImageRenderer(content: card)
                renderer.scale = 3
                let image = try #require(renderer.cgImage)
                let colorSpace = try #require(CGColorSpace(name: CGColorSpace.sRGB))
                let bytesPerRow = image.width * 4
                let context = try #require(CGContext(
                    data: nil, width: image.width, height: image.height, bitsPerComponent: 8,
                    bytesPerRow: bytesPerRow, space: colorSpace,
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                ))
                context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(image.width), height: CGFloat(image.height)))
                let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
                // Sample inside the leading tags, clear of the score and trailing preview.
                let column = Int((AnagramHomeCardLayout.horizontalPadding + 2) * renderer.scale)
                let streakRows = (0..<image.height).filter { row in
                    let index = row * bytesPerRow + column * 4
                    return bytes[index] > 180 && bytes[index + 2] < 60
                }
                let statusRows = (0..<image.height).filter { row in
                    let index = row * bytesPerRow + column * 4
                    return bytes[index + 2] > 180 && bytes[index] < 60
                }
                let streakFirst = try #require(streakRows.first)
                let streakLast = try #require(streakRows.last)
                let statusFirst = try #require(statusRows.first)
                let statusLast = try #require(statusRows.last)
                let gap = CGFloat(max(statusFirst - streakLast, streakFirst - statusLast) - 1) / renderer.scale

                #expect(abs(gap - AppLayout.homeCardBadgeSpacing) <= 0.5)
            }
        }
    }

    @MainActor
    @Test("All six Home games show final points in the result slot, including zero",
          arguments: HomeGamesLayout.Game.allCases)
    func resultSlot(game: HomeGamesLayout.Game) {
        let unfinished = HomeGameCardResult(game: game, score: nil)
        let expectedDimensions: String? = switch game {
        case .quickCrossword: "9×9"
        case .proCrossword: "13×13"
        default: nil
        }
        #expect(unfinished.dimensions == expectedDimensions)
        #expect(unfinished.isVisible == (expectedDimensions != nil))

        for score in [0, 3, 5] {
            let finished = HomeGameCardResult(game: game, score: score)
            #expect(finished.dimensions == nil)
            #expect(finished.isVisible)
        }
    }

    @MainActor
    @Test("Earned Home points use readable foregrounds for each card appearance",
          arguments: HomeGamesLayout.Game.allCases, [ColorScheme.light, .dark])
    func scoreColors(game: HomeGamesLayout.Game, appearance: ColorScheme) {
        let usesLightInk = game == .quickCrossword || game == .proCrossword
            || (game == .backword && appearance == .dark)
        let expected: Color = usesLightInk ? .appTextPrimary : .decifrOnRightPlace

        for score in [0, 3, 5] {
            let result = HomeGameCardResult(game: game, score: score, backgroundColorScheme: appearance)
            let isLightAnagram = game == .anagram && appearance == .light
            let foreground: Color = isLightAnagram ? .anagramHomeCardForeground
                : (appearance == .light ? .homeCardScoreLightForeground : expected)
            #expect(result.scoreForeground == foreground)
            #expect(result.scoreMaximumForeground == (isLightAnagram ? Color.anagramHomeCardForeground : expected).opacity(0.7))
        }
    }

    @MainActor
    @Test("Light Mode score colours follow the app appearance on cards with a dark background",
          arguments: HomeGamesLayout.Game.allCases)
    func lightModeScoreOnDarkCard(game: HomeGamesLayout.Game) {
        let result = HomeGameCardResult(game: game, score: 3,
                                        backgroundColorScheme: .dark, appColorScheme: .light)
        let previous = HomeGameCardResult(game: game, score: 3,
                                          backgroundColorScheme: .dark, appColorScheme: .dark)

        #expect(result.scoreForeground == (game == .anagram ? .anagramHomeCardForeground : Color.white))
        #expect(result.scoreMaximumForeground == (game == .anagram
            ? Color.anagramHomeCardForeground.opacity(0.7) : previous.scoreMaximumForeground))
    }

    @MainActor
    @Test("Quick and Pro Home cards use saved release points only for finished crosswords",
          arguments: [false, true])
    func completedCrosswordPoints(isWeekly: Bool) {
        let viewModel = HomeViewModel(puzzleService: PuzzleService(), storeService: StoreService())
        let progressKey = isWeekly ? \HomeViewModel.weeklyProgress : \HomeViewModel.todaysProgress
        let scoreKey = isWeekly ? \HomeViewModel.weeklyCrosswordScore : \HomeViewModel.dailyCrosswordScore
        #expect(viewModel[keyPath: scoreKey] == nil)

        var progress = UserProgress(puzzleId: "home-result", size: isWeekly ? 13 : 9,
                                    totalClues: 3, isWeekly: isWeekly)
        progress.completedClueIds = [1]
        progress.releaseDateScore = 2
        viewModel[keyPath: progressKey] = progress
        #expect(viewModel[keyPath: scoreKey] == nil)

        progress.completedAt = Date()
        progress.completedClueIds = [1, 2, 3]
        progress.releaseDateScore = 4
        viewModel[keyPath: progressKey] = progress
        #expect(viewModel[keyPath: scoreKey] == 4)

        progress.gaveUpAt = progress.completedAt
        progress.gaveUpScore = 3
        progress.releaseDateScore = 0
        viewModel[keyPath: progressKey] = progress
        #expect(viewModel[keyPath: scoreKey] == 0)

        progress.completedAt = nil
        progress.releaseDateScore = 2
        viewModel[keyPath: progressKey] = progress
        #expect(viewModel[keyPath: scoreKey] == 2)
    }

    @MainActor
    @Test("Home cards keep ten points between scaled logo artwork and the issue label",
          arguments: [HomeGamesLayout.Game.backword, .midword], [DynamicTypeSize.large, .accessibility1])
    func logoIssueSpacing(game: HomeGamesLayout.Game, textSize: DynamicTypeSize) {
        #if canImport(UIKit)
        let logo = UIView()
        let issue = UIView()
        let artwork: HomeGameLogoLayout.Artwork = game == .backword ? .backword : .midword
        let card = HomeGamePreviewCard(game: game, minimumHeight: AppLayout.cardHeightSmall) {
            HomeGameLogoLayout(artwork: artwork, idealImageHeight: AppLayout.homeCardLogoHeight) {
                GeometryReader { geometry in
                    CardRegionMarker(view: logo).frame(width: geometry.size.width, height: geometry.size.height)
                }
            }
        } issue: {
            CardRegionMarker(view: issue).frame(width: 28, height: 16)
        } status: {
            Color.clear.frame(width: 40, height: 24)
        } streak: {
            EmptyView()
        }
        .environment(\.dynamicTypeSize, textSize)
        .frame(width: 180)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 180, height: 10_000))
        let (logoFrame, issueFrame) = withLaidOutHostingController(host, size: size) {
            (logo.convert(logo.bounds, to: host.view), issue.convert(issue.bounds, to: host.view))
        }
        let artworkBottom = logoFrame.minY + logoFrame.height * artwork.bounds.maxY / artwork.size.height

        #expect(logoFrame.height > 0)
        #expect(abs(issueFrame.minY - artworkBottom - 10) < 0.5)
        #endif
    }

    @MainActor
    @Test("Visible title glyphs and issue numbers keep the same gap",
          arguments: ["DECIFR", "ANAGRAM", "QUICK\nCROSSWORD", "PRO\nCROSSWORD"],
          [DynamicTypeSize.large, .accessibility1])
    func headingIssueGlyphSpacing(title: String, textSize: DynamicTypeSize) throws {
        let isCrossword = title.contains("\n")
        let heading = HomeGameCardHeading(alignment: textSize.isAccessibilitySize ? .center : .leading, usesLogo: false) {
            Text(title)
                .font(AppFont.clueLabel(isCrossword ? 16 : 24))
                .tracking(3)
                .foregroundStyle(Color.green)
                .lineLimit(isCrossword ? 2 : 1)
                .minimumScaleFactor(0.35)
        } issue: {
            HomeCardIssueNumber(issueNumber: 108, color: .red)
        }
        .environment(\.dynamicTypeSize, textSize)
        .frame(width: textSize.isAccessibilitySize ? 240 : 140)

        let renderer = ImageRenderer(content: heading)
        renderer.scale = 3
        let image = try #require(renderer.cgImage)
        let colorSpace = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let bytesPerRow = image.width * 4
        let context = try #require(CGContext(
            data: nil, width: image.width, height: image.height, bitsPerComponent: 8,
            bytesPerRow: bytesPerRow, space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(image.width), height: CGFloat(image.height)))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        let rows = 0..<image.height
        let titleRows = rows.filter { row in
            (0..<image.width).contains { column in bytes[row * bytesPerRow + column * 4 + 1] > 80 }
        }
        let issueRows = rows.filter { row in
            (0..<image.width).contains { column in bytes[row * bytesPerRow + column * 4] > 80 }
        }
        let firstTitleRow = try #require(titleRows.first)
        let lastTitleRow = try #require(titleRows.last)
        let firstIssueRow = try #require(issueRows.first)
        let lastIssueRow = try #require(issueRows.last)
        let emptyRows = max(firstIssueRow - lastTitleRow, firstTitleRow - lastIssueRow) - 1
        let visibleGap = CGFloat(emptyRows) / renderer.scale

        #expect(abs(visibleGap - 10) <= 1)
    }

    @Test("The preview leaves room for card details at compact and regular widths",
          arguments: [CGFloat(244), 320, 600])
    func enhancedCardColumns(width: CGFloat) {
        let columns = HomeGamePreviewLayout.columnWidths(for: width)
        #expect(abs(columns.leading + columns.spacing + columns.preview - width) < 0.5)
        #expect(columns.preview > 0 && columns.preview <= AppLayout.homeGamePreviewMaxWidth)
        #expect(columns.leading > columns.preview)
    }

    @Test("Illustrative crossword numbers follow the sample Across and Down starts")
    func previewCrosswordClueNumbers() {
        let quick = HomeGamePreviewSamples.quickCrossword.flatMap { $0 }
        let pro = HomeGamePreviewSamples.proCrossword.flatMap { $0 }
        #expect(quick.indices.filter { quick[$0].clueNumber != nil } == [0, 1, 3, 5, 7, 10, 14, 16, 20, 23])
        #expect(pro.indices.filter { pro[$0].clueNumber != nil } == [0, 1, 3, 4, 7, 9, 13, 15, 19, 23, 25, 28, 31, 33, 37, 41, 43, 47])
        #expect(pro.compactMap(\.clueNumber) == Array(1...18))
    }

    @MainActor
    @Test("Crossword Home previews use greyscale and keep clue numbers inside their top-left corners",
          arguments: [HomeGamesLayout.Game.quickCrossword, .proCrossword], [ColorScheme.light, .dark])
    func crosswordPreviewRendering(game: HomeGamesLayout.Game, appearance: ColorScheme) throws {
        let rows = game == .quickCrossword ? HomeGamePreviewSamples.quickCrossword : HomeGamePreviewSamples.proCrossword
        for width: CGFloat in [84, 120] {
            let renderer = ImageRenderer(content: HomeGamePreview(game: game)
                .environment(\.colorScheme, appearance)
                .frame(width: width, height: width))
            renderer.scale = 3
            let image = try #require(renderer.cgImage)
            let colorSpace = try #require(CGColorSpace(name: CGColorSpace.sRGB))
            let bytesPerRow = image.width * 4
            let context = try #require(CGContext(
                data: nil, width: image.width, height: image.height, bitsPerComponent: 8,
                bytesPerRow: bytesPerRow, space: colorSpace,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: 0, y: 0, width: CGFloat(image.width), height: CGFloat(image.height)))
            let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
            let pixels = 0..<(image.width * image.height)

            #expect(pixels.allSatisfy { pixel in
                let index = pixel * 4
                let red = Int(bytes[index])
                return abs(red - Int(bytes[index + 1])) <= 1 && abs(red - Int(bytes[index + 2])) <= 1
            })

            // Only the clue numbers are brighter than the preview's grey fills and borders.
            let ink = pixels.filter { bytes[$0 * 4] > 145 }.map { pixel in
                CGPoint(x: (CGFloat(pixel % image.width) + 0.5) / renderer.scale,
                        y: (CGFloat(pixel / image.width) + 0.5) / renderer.scale)
            }
            let boardWidth = min(width - 2 * AppLayout.homeGamePreviewInset, AppLayout.homeGamePreviewCrosswordWidth)
            let size = LetterRowSizing(count: rows.count, availableWidth: boardWidth,
                                       preferredCellSize: AppLayout.homeGamePreviewTileSize, spacing: AppLayout.gridSpacing)
            let origin = (width - boardWidth) / 2
            let step = size.cellSize + size.spacing
            var expectedInkCount = 0
            for (row, cells) in rows.enumerated() {
                for (column, cell) in cells.enumerated() where cell.clueNumber != nil {
                    let inset = size.cellSize * 0.07
                    let corner = CGRect(x: origin + CGFloat(column) * step + inset,
                                        y: origin + CGFloat(row) * step + inset,
                                        width: size.cellSize * 0.68, height: size.cellSize * 0.68)
                    let count = ink.count(where: corner.contains)
                    #expect(count > 0, "Missing clue number \(cell.clueNumber ?? 0) at preview width \(width)")
                    expectedInkCount += count
                }
            }
            #expect(ink.count == expectedInkCount, "Clue number ink extends outside a top-left corner at preview width \(width)")
        }
    }

    @Test("The letter previews use the example feedback")
    func previewLetterFeedback() {
        #expect(HomeGamePreviewSamples.backwordLockedIndices == [0, 2])
        #expect(HomeGamePreviewSamples.decifrGuesses.map(\.word) == ["DIRECT", "DEICER", "DECIFR"])
        #expect(HomeGamePreviewSamples.decifrGuesses.last?.feedback == Array(repeating: .rightPlace, count: 6))
        #expect(HomeGamePreviewSamples.anagramLetters.sorted() == "ANAGRAM".sorted())
    }

    @Test("Decifr is the first Home game in both grid layouts")
    func decifrAppearsFirst() {
        #expect(HomeGamesLayout.games.first == .decifr)
        #expect(HomeGamesLayout.gamesBeforeArchiveButton.first == .decifr)
    }

    @MainActor
    @Test("Quick Crossword renders the gradient for each card appearance",
          arguments: [ColorScheme.light, .dark])
    func quickCrosswordGradient(appearance: ColorScheme) throws {
        let renderer = ImageRenderer(content: QuickCrosswordCardBackground(colorScheme: appearance)
            .frame(width: 200, height: 120))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        let colorSpace = try #require(CGColorSpace(name: CGColorSpace.sRGB))

        func rgb(x: Int, y: Int) throws -> [Int] {
            let sample = try #require(image.cropping(to: CGRect(x: x, y: y, width: 1, height: 1)))
            let context = try #require(CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: colorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(sample, in: CGRect(x: 0, y: 0, width: 1, height: 1))
            let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
            return (0..<3).map { Int(bytes[$0]) }
        }

        if appearance == .dark {
            let samples = [
                (x: 8, y: 111, expected: [121, 42, 45]),
                (x: 8, y: 8, expected: [161, 48, 51]),
                (x: 191, y: 111, expected: [164, 48, 51]),
                (x: 191, y: 8, expected: [204, 54, 57])
            ]
            for sample in samples {
                let actual = try rgb(x: sample.x, y: sample.y)
                #expect(zip(actual, sample.expected).allSatisfy { abs($0.0 - $0.1) < 8 })
            }
            return
        }

        let charcoal = try rgb(x: 10, y: 10)
        let coral = try rgb(x: 195, y: 31)
        let brick = try rgb(x: 180, y: 113)
        #expect(abs(charcoal[0] - 52) < 8 && abs(charcoal[1] - 39) < 8 && abs(charcoal[2] - 39) < 8)
        #expect(abs(coral[0] - 255) < 4 && abs(coral[1] - 75) < 4 && abs(coral[2] - 61) < 4)
        #expect(brick[0] > charcoal[0] && brick[0] < coral[0])
    }

    @Test("The final Home card has the same gap above the tab bar as between cards")
    func bottomScrollSpacing() {
        #expect(HomeGamesLayout.spacing == 20)
        #expect(HomeGamesLayout.scrollBottomPadding >= 0)
        #expect(HomeGamesLayout.scrollBottomPadding + AppLayout.homeTabBarTopPadding
                == HomeGamesLayout.spacing)
    }

    @Test("Normal game titles stay centred while header badges and footer keep the compact height",
          arguments: [CGFloat(180), 280, 600])
    func compactGameStates(width: CGFloat) {
        let states: [(identity: CGFloat, header: CGFloat, details: CGFloat, spacing: CGFloat)] = [
            (30, 0, 28, 8), // Anagram before completion.
            (AppLayout.midwordHomeCardLogoHeight, 32, 32, 8),
            (AppLayout.homeCardLogoHeight, 32, 32, 4),
            (38, 32, 32, 8) // Crossword title and footer.
        ]
        for heights in states {
            for minimumHeight: CGFloat in [128, 170] {
                let frames = HomeGameCardLayout.frames(
                    width: width, minimumHeight: minimumHeight,
                    heights: [.identity: heights.identity, .header: heights.header, .details: heights.details],
                    spacing: heights.spacing
                )
                #expect(frames.size.height == minimumHeight)
                #expect(frames.identity.midY == frames.size.height / 2)
                #expect(frames.identity.midX == width / 2)
                #expect(frames.details.maxY == minimumHeight)
                #expect(frames.identity.maxY + heights.spacing <= frames.details.minY)
                if heights.header > 0 {
                    #expect(frames.header.maxY + heights.spacing <= frames.identity.minY)
                }
            }
        }
    }

    @Test("Completed Backword grows enough for its current logo, cells, and footer")
    func completedBackword() {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 120,
            heights: [.header: 32, .identity: AppLayout.homeCardLogoHeight, .accessory: AppLayout.homeCardLetterCellSize, .details: 32],
            spacing: 4, identityPosition: .aboveFooter
        )
        #expect(frames.size.height == 128)
        #expect(frames.identity.minY == 0)
        #expect(frames.header.minY == 0)
        #expect(frames.accessory.minY == AppLayout.homeCardLogoHeight + 4)
        #expect(frames.details.maxY == 128)
        #expect(frames.accessory.maxY + 4 <= frames.details.minY)
    }

    @MainActor
    @Test("Hosted branding stays at the card centre independently of top and bottom badges")
    func hostedCenteredBrand() {
        #if canImport(UIKit)
        let brandView = UIView()
        let headerView = UIView()
        #else
        let brandView = NSView()
        let headerView = NSView()
        #endif
        let card = HomeGameCardContent(minimumHeight: 144) {
            CardRegionMarker(view: brandView).frame(width: 140, height: 38)
        } details: {
            Color.clear.frame(height: 32)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                CardRegionMarker(view: headerView).frame(width: 40, height: 16)
            } streak: {
                Color.clear.frame(width: 52, height: 32)
            }
        }
        .frame(width: 280)
        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        let (brandFrame, headerFrame) = withLaidOutHostingController(host, size: size) {
            (brandView.convert(brandView.bounds, to: host.view),
             headerView.convert(headerView.bounds, to: host.view))
        }
        let topDistance = headerFrame.minY
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutSubtreeIfNeeded()
        let brandFrame = brandView.convert(brandView.bounds, to: host)
        let headerFrame = headerView.convert(headerView.bounds, to: host)
        let topDistance = host.isFlipped ? headerFrame.minY : size.height - headerFrame.maxY
        #endif
        #expect(size.height == 144)
        #expect(abs(brandFrame.midX - size.width / 2) < 0.5)
        #expect(abs(brandFrame.midY - size.height / 2) < 0.5)
        #expect(abs(headerFrame.midX - size.width / 2) < 0.5)
        #expect(abs(topDistance - 12) < 0.5)
    }

    @MainActor
    @Test("Crossword title and dimensions centre together without increasing the compact height")
    func combinedCrosswordIdentity() {
        #if canImport(UIKit)
        let titleView = UIView()
        let dimensionsView = UIView()
        #else
        let titleView = NSView()
        let dimensionsView = NSView()
        #endif
        let card = HomeGameCardContent(minimumHeight: 144, spacing: .zero) {
            VStack(spacing: 4) {
                CardRegionMarker(view: titleView).frame(width: 140, height: 38)
                CardRegionMarker(view: dimensionsView).frame(width: 40, height: 16)
            }
        } details: {
            Color.clear.frame(height: 28)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                EmptyView()
            } streak: {
                Color.clear.frame(width: 52, height: 28)
            }
        }
        .frame(width: 280)
        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        let (titleFrame, dimensionsFrame) = withLaidOutHostingController(host, size: size) {
            (titleView.convert(titleView.bounds, to: host.view),
             dimensionsView.convert(dimensionsView.bounds, to: host.view))
        }
        let gap = dimensionsFrame.minY - titleFrame.maxY
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutSubtreeIfNeeded()
        let titleFrame = titleView.convert(titleView.bounds, to: host)
        let dimensionsFrame = dimensionsView.convert(dimensionsView.bounds, to: host)
        let gap = host.isFlipped
            ? dimensionsFrame.minY - titleFrame.maxY
            : titleFrame.minY - dimensionsFrame.maxY
        #endif
        let combinedFrame = titleFrame.union(dimensionsFrame)
        #expect(size.height == 144)
        #expect(abs(gap - 4) < 0.5)
        #expect(abs(combinedFrame.midY - size.height / 2) < 0.5)
        #expect(abs(titleFrame.midX - size.width / 2) < 0.5)
        #expect(abs(dimensionsFrame.midX - size.width / 2) < 0.5)
    }

    @Test("Accessibility text can grow the card without overlapping its footer")
    func enlargedText() {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 120,
            heights: [.header: 120, .identity: 200, .accessory: 180, .details: 180], spacing: 8
        )
        #expect(frames.header.maxY + 8 <= frames.identity.minY)
        #expect((frames.identity.minY + frames.accessory.maxY) / 2 == frames.size.height / 2)
        #expect(frames.accessory.minY == frames.identity.maxY + 8)
        #expect(frames.accessory.maxY + 8 <= frames.details.minY)
        #expect(frames.size.height > 120)
    }

    @MainActor
    @Test("Shared card content stays compact and grows when completed artwork needs space")
    func sharedContent() {
        let plain = HomeGameCardContent(minimumHeight: 144) {
            Color.clear.frame(height: AppLayout.midwordHomeCardLogoHeight)
        } details: {
            Color.clear.frame(height: 28)
        }
        let described = HomeGameCardContent(minimumHeight: 144, spacing: .zero) {
            VStack(spacing: 4) {
                Color.clear.frame(height: 38)
                Color.clear.frame(height: 16)
            }
        } details: {
            Color.clear.frame(height: 28)
        } header: {
            Color.clear.frame(height: 28)
        }
        let completed = HomeGameCardContent(minimumHeight: 144, identityPosition: .aboveFooter, spacing: 4) {
            Color.clear.frame(height: AppLayout.homeCardLogoHeight)
        } details: {
            Color.clear.frame(height: 32)
        } accessory: {
            Color.clear.frame(height: 32)
        } header: {
            HomeGameCardHeader(spacing: 8) {
                EmptyView()
            } streak: {
                Color.clear.frame(width: 52, height: 32)
            }
        }
        for (card, expectedHeight) in [(AnyView(plain), CGFloat(144)), (AnyView(described), 144), (AnyView(completed), 152)] {
            #if canImport(UIKit)
            let host = UIHostingController(rootView: card)
            let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
            #else
            let host = NSHostingView(rootView: card.frame(width: 280))
            let size = host.fittingSize
            #endif
            #expect(size.width == 280)
            #expect(size.height == expectedHeight)
        }
    }

    @Test("Omitted SwiftUI regions do not shift the title or require array slots")
    func omittedRegions() {
        let cases: [[HomeGameCardLayout.Region: CGFloat]] = [
            [:],
            [.identity: 30],
            [.identity: 30, .details: 48],
            [.identity: 64, .accessory: 20],
            [.details: 48]
        ]
        for heights in cases {
            let frames = HomeGameCardLayout.frames(
                width: 280, minimumHeight: 120, heights: heights, spacing: 8
            )

            #expect((frames.identity.minY + frames.accessory.maxY) / 2 == frames.size.height / 2)
            #expect(frames.details.height == heights[.details, default: 0])
            #expect(frames[.identity] == frames.identity)
            #expect(frames.size.height >= 120)
        }
    }

    @MainActor
    @Test("SwiftUI can measure cards with a missing footer",
          arguments: [false, true])
    func measuresConditionalSubviews(showDetails: Bool) {
        let card = HomeGameCardLayout(minimumHeight: 120, spacing: 8) {
            Color.clear.frame(width: 280, height: 30)
                .layoutValue(key: HomeGameCardLayout.RegionKey.self, value: .identity)
            if showDetails {
                Color.clear.frame(width: 280, height: 28)
                    .layoutValue(key: HomeGameCardLayout.RegionKey.self, value: .details)
            }
        }

        #if canImport(UIKit)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))
        #else
        let host = NSHostingView(rootView: card)
        let size = host.fittingSize
        #endif

        #expect(size.width == 280)
        #expect(size.height == 120)
    }
}

#if canImport(UIKit)
private struct CardRegionMarker: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
#else
private struct CardRegionMarker: NSViewRepresentable {
    let view: NSView
    func makeNSView(context: Context) -> NSView { view }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
#endif

@Suite("Top-aligned Home card geometry")
struct HomeGameCardTopAlignmentTests {
    @Test("A large footer does not reserve matching empty space above the heading",
          arguments: [CGFloat(60), 180])
    func footerDoesNotShiftHeading(footerHeight: CGFloat) {
        let frames = HomeGameCardLayout.frames(
            width: 320, minimumHeight: 144,
            heights: [.identity: 90, .accessory: 120, .details: footerHeight],
            spacing: 8, identityPosition: .top
        )

        #expect(frames.identity.minY == 0)
        #expect(frames.accessory.minY == 98)
        #expect(frames.details.minY == 226)
        #expect(frames.size.height == 226 + footerHeight)
    }

    @Test("Equal-height cards keep the heading at the top and all footers at the bottom",
          arguments: [CGFloat(0), 60, 180])
    func sharedHeight(footerHeight: CGFloat) {
        let frames = HomeGameCardLayout.frames(
            width: 320, minimumHeight: 600,
            heights: [.identity: 90, .accessory: 120, .details: footerHeight],
            spacing: 8, identityPosition: .top
        )

        #expect(frames.size.height == 600)
        #expect(frames.identity.minY == 0)
        #expect(frames.accessory.minY == 98)
        #expect(frames.accessory.maxY + 8 <= frames.details.minY)
        #expect(frames.details.maxY == 600)
    }

    @Test("Top-aligned content grows to fit each region without overlaps",
          arguments: [CGFloat(0), 80], [CGFloat(0), 120])
    func contentFits(headerHeight: CGFloat, accessoryHeight: CGFloat) {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 144,
            heights: [.header: headerHeight, .identity: 200, .accessory: accessoryHeight, .details: 180],
            spacing: 8, identityPosition: .top
        )

        #expect(frames.identity.minY == (headerHeight > 0 ? headerHeight + 8 : 0))
        #expect(frames.accessory.minY == frames.identity.maxY + (accessoryHeight > 0 ? 8 : 0))
        #expect(frames.accessory.maxY + 8 <= frames.details.minY)
        #expect(frames.details.maxY == frames.size.height)
    }
}
