import CryptoKit
import Foundation
import ImageIO
import Testing

@Suite("Refreshed App Store screenshot assets")
struct AppStoreScreenshotAssetsTests {
    private var repository: URL {
        URL(fileURLWithPath: #filePath).resolvingSymlinksInPath()
            .deletingLastPathComponent().deletingLastPathComponent()
    }

    private struct Manifest: Decodable {
        let release_root: String
        let screenshots: [Screenshot]
    }

    private struct Screenshot: Decodable {
        let key: String
        let file: String
        let source: String
        let headline: String
        let width: Int
        let height: Int
        let status: String
        let source_sha256: String?
    }

    @Test("Refreshed uploads retain original captures and meet the export contract",
          arguments: ["home", "ipad", "decifr"])
    func refreshedUpload(key: String) throws {
        let manifest = try JSONDecoder().decode(Manifest.self, from: Data(contentsOf:
            repository.appendingPathComponent("docs/intervls-rebrand/capture-manifest.json")))
        let entries = manifest.screenshots.filter { $0.key == key }
        #expect(entries.count == 1)
        let entry = try #require(entries.first)
        let root = repository.appendingPathComponent(manifest.release_root)
        let capture = try Data(contentsOf: root.appendingPathComponent(entry.source))
        let hash = SHA256.hash(data: capture).map { String(format: "%02x", $0) }.joined()
        #expect(hash == entry.source_sha256)
        #expect(entry.status == "ready_for_review")
        let data = try Data(contentsOf: root.appendingPathComponent(entry.file))
        #expect(data == (try Data(contentsOf: root.appendingPathComponent("generated/\(key).png"))))
        let imageSource = try #require(CGImageSourceCreateWithData(data as CFData, nil))
        let image = try #require(CGImageSourceCreateImageAtIndex(imageSource, 0, nil))
        #expect(image.width == (key == "ipad" ? 2064 : 1206))
        #expect(image.height == (key == "ipad" ? 2752 : 2622))
        #expect(image.width == entry.width && image.height == entry.height)
        #expect(image.alphaInfo == .none || image.alphaInfo == .noneSkipLast || image.alphaInfo == .noneSkipFirst)
        #expect(image.colorSpace?.name == CGColorSpace.sRGB)
        let source = try #require(CGImageSourceCreateWithData(capture as CFData, nil))
        let original = try #require(CGImageSourceCreateImageAtIndex(source, 0, nil))
        #expect(original.width == (key == "ipad" ? 2064 : 1170))
        #expect(original.height == (key == "ipad" ? 2752 : 2532))
        if key == "home" {
            #expect(entry.headline == "Five free daily games")
        }
    }
}
