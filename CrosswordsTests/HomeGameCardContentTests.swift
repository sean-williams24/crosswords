import SwiftUI
import Testing
import UIKit
@testable import Backword

@MainActor
@Suite("Centred Home game card content")
struct HomeGameCardContentTests {
    @Test("Midword Home logo scales like Backword from its smaller base height",
          arguments: [DynamicTypeSize.large, .xxxLarge, .accessibility1, .accessibility5])
    func midwordLogoScalesLikeBackword(dynamicTypeSize: DynamicTypeSize) {
        let proposal = CGSize(width: 280, height: 10_000)
        let midword = UIHostingController(rootView: MidwordHomeCardLogo()
            .environment(\.dynamicTypeSize, dynamicTypeSize))
            .sizeThatFits(in: proposal)
        let backword = UIHostingController(rootView: BackwordLogo(frame: AppLayout.homeCardLogoHeight)
            .environment(\.dynamicTypeSize, dynamicTypeSize))
            .sizeThatFits(in: proposal)

        let expectedHeight = backword.height * AppLayout.midwordHomeCardLogoHeight / AppLayout.homeCardLogoHeight
        #expect(abs(midword.height - expectedHeight) < 0.5)
        #expect(midword.height < backword.height)
        #expect(midword.width <= proposal.width)
        if dynamicTypeSize == .large {
            #expect(abs(midword.height - AppLayout.midwordHomeCardLogoHeight) < 0.5)
        }
    }

    @Test("Midword Home logo grows beyond its default height at larger Dynamic Type sizes",
          arguments: [DynamicTypeSize.xxxLarge, .accessibility1, .accessibility5])
    func midwordLogoGrows(dynamicTypeSize: DynamicTypeSize) {
        let size = UIHostingController(rootView: MidwordHomeCardLogo()
            .environment(\.dynamicTypeSize, dynamicTypeSize))
            .sizeThatFits(in: CGSize(width: 280, height: 10_000))

        #expect(size.height > AppLayout.midwordHomeCardLogoHeight)
    }

    @Test("Pro Home cards retain their dark surface and white Unlock badge")
    func proCardUsesDarkPalette() {
        let colorScheme = WeeklyCrosswordCardAppearance.colorScheme
        #expect(colorScheme == .dark)

        let traits = UITraitCollection(userInterfaceStyle: colorScheme == .dark ? .dark : .light)
        let background = UIColor(Color.appSurface).resolvedColor(with: traits)
        var red: CGFloat = 0
        var green: CGFloat = 0
        var blue: CGFloat = 0
        var alpha: CGFloat = 0
        #expect(background.getRed(&red, green: &green, blue: &blue, alpha: &alpha))
        #expect(abs(red - 0.102) < 0.001)
        #expect(abs(green - 0.102) < 0.001)
        #expect(abs(blue - 0.102) < 0.001)
        #expect(alpha == 1)
        #expect(Color.homeCardProOnlyForeground(for: colorScheme) == .white)
    }

    @Test("Brand and completion details fit narrow cards as text grows",
          arguments: [DynamicTypeSize.large, .xLarge, .accessibility5])
    func contentFitsNarrowCard(dynamicTypeSize: DynamicTypeSize) {
        let card = HomeGameCardContent(minimumHeight: AppLayout.cardHeightSmall) {
            Text("QUICK\nCROSSWORD")
                .font(AppFont.clueLabel(16))
        } details: {
            VStack(alignment: .trailing) {
                Text("In Progress")
                    .font(AppFont.caption())
                Text("4 / 5    12-day streak")
                    .font(AppFont.caption())
            }
        }
        .environment(\.dynamicTypeSize, dynamicTypeSize)
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))

        #expect(size.width <= 280.5)
        #expect(size.height >= AppLayout.cardHeightSmall)
    }

    @Test("Midword Home streak uses release-day wins and resets when records change")
    func midwordHomeStreak() throws {
        let now = try #require(ISO8601DateFormatter().date(from: "2026-10-12T12:00:00Z"))
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(secondsFromGMT: 0))
        let releaseCalendar = ContentReleaseCalendar(now: now, calendar: calendar)
        var yesterday = MidwordProgress(date: "2026-10-11")
        yesterday.completedAt = now.addingTimeInterval(-86_400)
        yesterday.won = true
        yesterday.releaseDateScore = 5
        var today = MidwordProgress(date: "2026-10-12")
        today.completedAt = now
        today.won = true
        today.releaseDateScore = 4
        let service = MidwordService()
        service.refreshStats(progressRecords: [yesterday, today], releaseCalendar: releaseCalendar)
        #expect(service.currentStreak == 2)
        today.won = false
        today.releaseDateScore = 0
        service.refreshStats(progressRecords: [yesterday, today], releaseCalendar: releaseCalendar)
        #expect(service.currentStreak == 0)
        service.refreshStats(progressRecords: [yesterday], releaseCalendar: releaseCalendar)
        #expect(service.currentStreak == 1)
        service.refreshStats(progressRecords: [], releaseCalendar: releaseCalendar)
        #expect(service.currentStreak == 0)
    }

    @Test("Home streak popovers pair light text with a dark surface")
    func streakPopupContrast() {
        var environment = EnvironmentValues()
        environment.colorScheme = StreakButton.popupColorScheme
        let text = Color.appTextPrimary.resolve(in: environment)
        let surface = Color.appSurface.resolve(in: environment)

        #expect([text.red, text.green, text.blue].allSatisfy { $0 > 0.8 })
        #expect([surface.red, surface.green, surface.blue].allSatisfy { $0 < 0.2 })
    }

    @Test("Anagram Home title and badge colours preserve dark mode", arguments: [ColorScheme.light, .dark])
    func anagramHomePalette(appearance: ColorScheme) {
        #expect(Color.anagramHomeCardTitle(for: appearance) == (appearance == .light ? .anagramOrange : .anagramOnOrange))
        #expect(Color.anagramHomeCardBadgeForeground(for: appearance) == (appearance == .light
            ? .anagramHomeCardForeground : .homeCardBadgeForeground(for: .dark)))
    }

    @Test("Anagram uses the shared streak button with its own badge colours", arguments: [false, true])
    func anagramStreakButton(solved: Bool) throws {
        let now = try #require(ISO8601DateFormatter().date(from: "2026-10-12T12:00:00Z"))
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(secondsFromGMT: 0))
        let puzzle = AnagramPuzzle(id: "anagram", date: "2026-10-12", puzzleNumber: 1,
                                   schemaVersion: 1, answer: "TRIANGLE", acceptedAnswers: [],
                                   initialScramble: "RAGTLINE")
        var progress = AnagramProgress(puzzle: puzzle, now: now)
        progress.outcome = .solved
        progress.completedAt = now
        progress.releaseDateScore = 5
        let summary = AnagramHomeCardSummary(progress: solved ? progress : nil,
                                             history: solved ? [progress] : [],
                                             now: now, calendar: calendar)
        let button = AnagramCard(puzzle: puzzle, summary: summary, open: {}).streakButton

        #expect(button.streak == (solved ? 1 : 0))
        #expect(button.badgeBackground == Color.anagramHomeCardForeground.opacity(0.12))
        #expect(button.textColor == .anagramHomeCardForeground)
        #expect(button.flameColor == .anagramHomeCardForeground)
    }

    @Test("Cards without an issue or score retain their minimum height")
    func placeholderKeepsCardHeight() {
        let card = HomeGameCardContent(minimumHeight: AppLayout.cardHeightSmall) {
            Text("ANAGRAM")
                .font(AppFont.clueLabel(24))
        } details: {
            ProgressView()
        }
        let host = UIHostingController(rootView: card)
        let size = host.sizeThatFits(in: CGSize(width: 280, height: 10_000))

        #expect(size.width <= 280.5)
        #expect(size.height >= AppLayout.cardHeightSmall)
    }
}
