import Testing
@testable import Backword

@Suite("Completion celebration layout")
struct CompletionCelebrationLayoutTests {
    @Test("Normal motion uses full celebration particles")
    func normalMotionUsesFullParticleCounts() {
        let layout = CompletionCelebrationLayout(reduceMotion: false)

        #expect(layout.tileCount == 7)
        #expect(layout.sparkleCount == 14)
    }

    @Test("Reduced motion disables moving particles")
    func reducedMotionDisablesMovingParticles() {
        let layout = CompletionCelebrationLayout(reduceMotion: true)

        #expect(layout.tileCount == 0)
        #expect(layout.sparkleCount == 0)
    }

    @Test("Banner height stays compact")
    func bannerHeightStaysCompact() {
        let fullMotion = CompletionCelebrationLayout(reduceMotion: false)
        let reducedMotion = CompletionCelebrationLayout(reduceMotion: true)

        #expect((120...200).contains(fullMotion.bannerHeight))
        #expect((120...200).contains(reducedMotion.bannerHeight))
        #expect(reducedMotion.bannerHeight < fullMotion.bannerHeight)
    }

    @Test("Solved tiles land close to a horizontal line")
    func solvedTilesLandCloseToHorizontalLine() {
        let layout = CompletionCelebrationLayout(reduceMotion: false)
        let offsets = (0..<layout.tileCount).map { layout.tileOffset(for: $0, progress: true) }
        let verticalOffsets = offsets.map(\.height)
        let horizontalOffsets = offsets.map(\.width)

        #expect(verticalOffsets.max() == -18)
        #expect(verticalOffsets.min() == -22)
        #expect(horizontalOffsets.max() == 132)
        #expect(horizontalOffsets.min() == -132)
    }

    @Test("Six-letter answer tiles stay centered and wide")
    func sixLetterAnswerTilesStayCenteredAndWide() {
        let layout = CompletionCelebrationLayout(reduceMotion: false, tileCount: 6)
        let offsets = (0..<layout.tileCount).map { layout.tileOffset(for: $0, progress: true) }
        let verticalOffsets = offsets.map(\.height)
        let horizontalOffsets = offsets.map(\.width)

        #expect(verticalOffsets.max() == -18)
        #expect(verticalOffsets.min() == -22)
        #expect(horizontalOffsets.max() == 120)
        #expect(horizontalOffsets.min() == -120)
    }
}
