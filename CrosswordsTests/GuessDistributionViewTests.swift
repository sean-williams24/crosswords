import SwiftUI
import Testing
@testable import Backword

@MainActor
@Suite("Guess distribution reveal")
struct GuessDistributionViewTests {
    private let width = 320

    @Test("Revealing the bars leaves the label columns fixed and fills from the leading edge")
    func revealOnlyChangesBarPixels() throws {
        let (height, before) = try render(revealsBars: false)
        let (revealedHeight, after) = try render(revealsBars: true)
        try #require(height == revealedHeight)

        // The card has a 20-point inset and each label has a 16-point frame.
        // Check both label columns across the entire card, including the highlighted count.
        let labelColumns = Array(20..<36) + Array((width - 36)..<(width - 20))
        let labelPixelsMatch = (0..<height).allSatisfy { y in
            labelColumns.allSatisfy { x in
                let offset = (y * width + x) * 4
                return before[offset..<(offset + 4)] == after[offset..<(offset + 4)]
            }
        }
        #expect(labelPixelsMatch)

        let halfBarCenter = height - 20 - 16
        let fullBarCenter = halfBarCenter - 32 - 10
        func pixelChanged(x: Int, y: Int) -> Bool {
            let offset = (y * width + x) * 4
            return before[offset..<(offset + 4)] != after[offset..<(offset + 4)]
        }
        #expect(pixelChanged(x: 50, y: fullBarCenter))
        #expect(pixelChanged(x: 50, y: halfBarCenter))
        #expect(pixelChanged(x: width - 50, y: fullBarCenter))
        #expect(!pixelChanged(x: width - 50, y: halfBarCenter))
    }

    private func render(revealsBars: Bool) throws -> (Int, [UInt8]) {
        let renderer = ImageRenderer(content: GuessDistributionView(
            counts: [1: 8, 2: 4], highlightGuessCount: 2, animatesBars: revealsBars, guessLimit: 2
        )
        .frame(width: CGFloat(width))
        .environment(\.layoutDirection, .leftToRight)
        .environment(\.dynamicTypeSize, .large))
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        try #require(image.width == width)

        var pixels = [UInt8](repeating: 0, count: width * image.height * 4)
        try pixels.withUnsafeMutableBytes { buffer in
            let context = try #require(CGContext(
                data: buffer.baseAddress, width: width, height: image.height,
                bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: image.height))
        }
        return (image.height, pixels)
    }
}
