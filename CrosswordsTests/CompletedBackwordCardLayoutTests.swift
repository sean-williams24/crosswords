import SwiftUI
import UIKit
import Testing
@testable import Backword

@Suite("Completed Backword Home card alignment")
struct CompletedBackwordCardLayoutTests {
    @Test("Logo and cells centre above the footer in taller iPad and shared grid cards",
          arguments: [CGFloat(170), 240, 400], [CGFloat(280), 450, 600])
    func tallerCards(height: CGFloat, width: CGFloat) {
        let frames = HomeGameCardLayout.frames(
            width: width, minimumHeight: height,
            heights: [.header: 32, .identity: 56, .accessory: 32, .details: 32],
            spacing: 4, identityPosition: .aboveFooter
        )

        let branding = frames.identity.union(frames.accessory)
        let spaceAbove = branding.minY
        let spaceBelow = frames.details.minY - 4 - branding.maxY
        #expect(spaceAbove > 0)
        #expect(spaceAbove == spaceBelow)
        #expect(branding.midX == width / 2)
        #expect(frames.accessory.minY - frames.identity.maxY == 4)
        #expect(frames.header.minY == 0)
        #expect(frames.details.maxY == height)
        #expect(frames.size.height == height)
    }

    @Test("Compact iPhone cards retain their existing logo, cells and footer positions")
    func compactCard() {
        let frames = HomeGameCardLayout.frames(
            width: 280, minimumHeight: 120,
            heights: [.header: 32, .identity: 56, .accessory: 32, .details: 32],
            spacing: 4, identityPosition: .aboveFooter
        )

        #expect(frames.size.height == 128)
        #expect(frames.identity.minY == 0)
        #expect(frames.accessory.minY == 60)
        #expect(frames.details.minY == 96)
        #expect(frames.header.minY == 0)
    }

    @Test("Larger completed content grows the card without overlapping the footer",
          arguments: [CGFloat(170), 700])
    func enlargedContent(height: CGFloat) {
        let frames = HomeGameCardLayout.frames(
            width: 450, minimumHeight: height,
            heights: [.header: 120, .identity: 200, .accessory: 180, .details: 180],
            spacing: 4, identityPosition: .aboveFooter
        )

        #expect(frames.identity.minY >= 0)
        #expect(frames.accessory.minY == frames.identity.maxY + 4)
        #expect(frames.accessory.maxY + 4 <= frames.details.minY)
        #expect(frames.header.maxY + 4 <= frames.details.minY)
        #expect(frames.identity.minY == frames.details.minY - 4 - frames.accessory.maxY)
        #expect(frames.size.height >= height)
    }
}

@MainActor
@Suite("Backword Home completion content")
struct BackwordHomeCompletionContentTests {
    @Test("Solved words reserve no completion row at any Home card width or text size",
          arguments: [CGFloat(160), 280, 600],
          [DynamicTypeSize.large, .accessibility3])
    func solvedWordIsOmitted(width: CGFloat, textSize: DynamicTypeSize) {
        let service = BackwordService(loadOnInit: false)
        service.todaysWord = BackwordWord(id: "test", date: "2026-12-30",
                                         puzzleNumber: 274, word: "RAMBLE", clue: "WANDER")
        var progress = BackwordProgress(date: "2026-12-30")
        progress.guesses = ["RAMBLE"]
        progress.wonFlag = true
        progress.completedAt = Date()
        let card = BackwordCard(service: service, progress: progress, showBackword: {})
        let host = UIHostingController(rootView: VStack(spacing: 0) {
            card.completionDetails
        }.environment(\.dynamicTypeSize, textSize))

        let size = host.sizeThatFits(in: CGSize(width: width, height: 1_000))

        #expect(size.height == 0)
    }

    @Test("Failed attempts retain their guess indicators")
    func failedAttemptKeepsIndicators() {
        var progress = BackwordProgress(date: "2026-12-30")
        progress.guesses = Array(repeating: "BUNDLE", count: 5)
        progress.completedAt = Date()
        let card = BackwordCard(service: BackwordService(loadOnInit: false),
                                progress: progress, showBackword: {})
        let host = UIHostingController(rootView: VStack(spacing: 0) {
            card.completionDetails
        })

        let size = host.sizeThatFits(in: CGSize(width: 280, height: 1_000))

        #expect(size.height == AppLayout.decifrCapsuleHeight)
    }
}
