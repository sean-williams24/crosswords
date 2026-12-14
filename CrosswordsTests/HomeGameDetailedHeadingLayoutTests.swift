import SwiftUI
import Testing
@testable import Backword

@Suite("Detailed Home card headings")
struct HomeGameDetailedHeadingLayoutTests {
    private func layout(rtl: Bool = false) -> HomeGameDetailedHeadingLayout {
        HomeGameDetailedHeadingLayout(horizontalSpacing: 12, titleIssueSpacing: 10,
                                      titleStreakSpacing: 12,
                                      layoutDirection: rtl ? .rightToLeft : .leftToRight)
    }

    @Test("All six headings share the preview edge despite different logos and streaks",
          arguments: [CGFloat(240), 320], [false, true])
    func sharedPreviewEdge(width: CGFloat, rtl: Bool) {
        let titles: [CGSize] = [
            CGSize(width: 160, height: 28), CGSize(width: 90, height: 43),
            CGSize(width: 85, height: 38), CGSize(width: 210, height: 32),
            CGSize(width: 280, height: 40), CGSize(width: 260, height: 24)
        ]
        let issues = [CGSize(width: 40, height: 16), CGSize(width: 40, height: 20)]
        let streaks: [CGSize] = [CGSize(width: 44, height: 26), .zero, .zero, .zero,
                                 CGSize(width: 60, height: 32), .zero]
        var shared = layout(rtl: rtl)
        shared.minimumHeight = titles.indices.map { index in
            shared.frames(width: width, title: titles[index], idealTitleWidth: titles[index].width,
                          issue: issues[index % issues.count], streak: streaks[index]).size.height
        }.max() ?? 0

        for index in titles.indices {
            let frames = shared.frames(width: width, title: titles[index], idealTitleWidth: titles[index].width,
                                       issue: issues[index % issues.count], streak: streaks[index])
            #expect(frames.title.minY == 0)
            #expect(frames.size.width == width)
            #expect(frames.size.height == shared.minimumHeight)
            #expect(frames.issue.maxY == shared.minimumHeight)
            if !frames.streakBesideTitle && streaks[index].height > 0 {
                #expect(frames.streak.maxY == shared.minimumHeight)
            }
        }
    }

    @Test("Shared headings still grow for larger text instead of overlapping rows")
    func sharedHeightWithLargerText() {
        var shared = layout()
        shared.minimumHeight = 60
        let frames = shared.frames(width: 240, title: CGSize(width: 240, height: 96),
                                   idealTitleWidth: 320, issue: CGSize(width: 60, height: 50),
                                   streak: CGSize(width: 60, height: 42))
        #expect(frames.size.height == 158)
        #expect(frames.issue.minY - frames.title.maxY == 12)
        #expect(frames.issue.maxY == frames.streak.maxY)
    }

    @Test("Roomy headings keep streaks at the trailing top corner")
    func roomyHeading() {
        let frames = layout().frames(width: 320, title: CGSize(width: 180, height: 30),
                                     idealTitleWidth: 180, issue: CGSize(width: 40, height: 16),
                                     streak: CGSize(width: 44, height: 26))
        #expect(frames.streakBesideTitle)
        #expect(frames.title.minY == 0)
        #expect(frames.streak.minY == 0)
        #expect(frames.streak.maxX == 320)
        #expect(frames.issue.minY - frames.title.maxY == 10)
        #expect(frames.size.height == 56)
    }

    @Test("Crowded headings give the title full width and lower the streak",
          arguments: [CGFloat(28), 56, 96], [CGFloat(26), 42])
    func crowdedHeading(titleHeight: CGFloat, streakHeight: CGFloat) {
        let frames = layout().frames(width: 240, title: CGSize(width: 240, height: titleHeight),
                                     idealTitleWidth: 220, issue: CGSize(width: 40, height: 16),
                                     streak: CGSize(width: 44, height: streakHeight))
        #expect(!frames.streakBesideTitle)
        #expect(frames.title.minY == 0)
        #expect(frames.title.width == 240)
        #expect(frames.streak.minY - frames.title.maxY == 12)
        #expect(frames.issue.maxY == frames.streak.maxY)
        #expect(frames.issue.maxY == frames.size.height)
        #expect(frames.streak.maxX == 240)
    }

    @Test("An exact fit keeps the streak at the top; one point less lowers it")
    func fitBoundary() {
        for width: CGFloat in [235, 236] {
            let frames = layout().frames(width: width, title: CGSize(width: 180, height: 30),
                                         idealTitleWidth: 180, issue: CGSize(width: 40, height: 16),
                                         streak: CGSize(width: 44, height: 26))
            #expect(frames.streakBesideTitle == (width == 236))
        }
    }

    @Test("A missing streak reserves no badge space or extra heading height")
    func noStreak() {
        let frames = layout().frames(width: 240, title: CGSize(width: 240, height: 22),
                                     idealTitleWidth: 300, issue: CGSize(width: 40, height: 16), streak: .zero)
        #expect(frames.title.width == 240)
        #expect(frames.issue.minY - frames.title.maxY == 10)
        #expect(frames.size.height == 48)
    }

    @Test("Loading headings reserve no empty issue or streak rows")
    func loadingHeading() {
        let frames = layout().frames(width: 240, title: CGSize(width: 180, height: 22),
                                     idealTitleWidth: 180, issue: .zero, streak: .zero)
        #expect(frames.size.height == frames.title.height)
    }

    @Test("Large issue labels and streaks share the bottom edge regardless of their height")
    func tallerIssue() {
        let frames = layout().frames(width: 240, title: CGSize(width: 240, height: 56),
                                     idealTitleWidth: 300, issue: CGSize(width: 60, height: 50),
                                     streak: CGSize(width: 44, height: 26))
        #expect(frames.issue.minY - frames.title.maxY == 12)
        #expect(frames.issue.maxY == frames.streak.maxY)
        #expect(frames.size.height == 118)
    }

    @Test("RTL headings mirror placement while preserving title and issue spacing",
          arguments: [CGFloat(240), 320])
    func rightToLeft(width: CGFloat) {
        let title = CGSize(width: 180, height: 30)
        let issue = CGSize(width: 40, height: 16)
        let streak = CGSize(width: 60, height: 26)
        let ltr = layout().frames(width: width, title: title, idealTitleWidth: 180, issue: issue, streak: streak)
        let rtl = layout(rtl: true).frames(width: width, title: title, idealTitleWidth: 180, issue: issue, streak: streak)
        #expect(ltr.size == rtl.size)
        #expect(rtl.title.maxX == width)
        #expect(rtl.issue.maxX == width)
        #expect(rtl.streak.minX == 0)
        #expect(ltr.issue.minY == rtl.issue.minY)
        #expect(ltr.streak.minY == rtl.streak.minY)
    }
}
