import Foundation
import Testing

@Suite("Shared accent colour")
struct AccentColorAssetTests {
    @Test("Light blue is slightly darker and dark blue retains its existing shade")
    func appearances() throws {
        let root = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath()
            .deletingLastPathComponent().deletingLastPathComponent()
        let data = try Data(contentsOf: root.appendingPathComponent(
            "Backword/Resources/Assets.xcassets/Accent.colorset/Contents.json"))
        let asset = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let colors = try #require(asset["colors"] as? [[String: Any]])
        #expect(colors.count == 2)
        for entry in colors {
            let dark = (entry["appearances"] as? [[String: String]])?.contains {
                $0["appearance"] == "luminosity" && $0["value"] == "dark"
            } == true
            let color = try #require(entry["color"] as? [String: Any])
            #expect(color["color-space"] as? String == "srgb")
            #expect(color["components"] as? [String: String] == (dark
                ? ["red": "0.200", "green": "0.467", "blue": "0.694", "alpha": "1.000"]
                : ["red": "0.239", "green": "0.506", "blue": "0.733", "alpha": "1.000"]))
        }
        let css = try String(contentsOf: root.appendingPathComponent("web/src/styles.css"), encoding: .utf8)
        let lightTheme = try #require(css.range(of: "html[data-theme=\"light\"] {"))
        let rules = try #require(css[lightTheme.upperBound...].split(separator: "}").first)
        #expect(rules.contains("--app-accent: #3d81bb;"))
        #expect(rules.contains("--app-accent-rgb: 61 129 187;"))
    }
}

@Suite("iOS light palette matches web")
struct LightModeColorAssetTests {
    private let root = URL(fileURLWithPath: #filePath).resolvingSymlinksInPath()
        .deletingLastPathComponent().deletingLastPathComponent()

    @Test("Semantic assets use the web light theme's sRGB colours", arguments: [
        ("Background", "app-background"),
        ("Surface", "app-surface"),
        ("GridLine", "app-grid"),
        ("TextPrimary", "app-text-primary"),
        ("TextSecondary", "app-text-secondary"),
        ("Accent", "app-accent"),
        ("AnagramOrange", "anagram-accent"),
        ("AnagramGaveUp", "anagram-gave-up"),
        ("AnagramSurface", "anagram-surface"),
        ("AnagramHomeCardBackground", "anagram-surface"),
        ("AnagramHomeCardForeground", "anagram-ink"),
        ("AnagramInk", "anagram-ink"),
        ("AnagramOnOrange", "anagram-on-accent"),
        ("AnagramSecondary", "anagram-secondary")
    ])
    func lightAssetMatchesWeb(name: String, token: String) throws {
        let colors = try loadColors(name)
        let entry = try #require(colors.first { $0["appearances"] == nil })
        let color = try #require(entry["color"] as? [String: Any])
        #expect(color["color-space"] as? String == "srgb")
        let components = try #require(color["components"] as? [String: String])

        let css = try String(contentsOf: root.appendingPathComponent("web/src/styles.css"), encoding: .utf8)
        let blocks = try NSRegularExpression(pattern: "html\\[data-theme=\"light\"\\] \\{([^}]+)\\}")
        let lightRules = blocks.matches(in: css, range: NSRange(css.startIndex..., in: css))
            .compactMap { Range($0.range(at: 1), in: css).map { String(css[$0]) } }
            .joined(separator: "\n")
        let rule = try NSRegularExpression(pattern: "--\(token): #([a-fA-F0-9]{6});")
        let match = try #require(rule.firstMatch(in: lightRules, range: NSRange(lightRules.startIndex..., in: lightRules)))
        let range = try #require(Range(match.range(at: 1), in: lightRules))
        let rgb = try #require(Int(lightRules[range], radix: 16))
        for (channel, shift) in [("red", 16), ("green", 8), ("blue", 0)] {
            let value = try #require(components[channel])
            let actual = try component(value)
            let expected = Double((rgb >> shift) & 255) / 255
            // Existing assets round decimal components to three places.
            #expect(abs(actual - expected) <= 0.0005)
        }
        #expect(try component(#require(components["alpha"])) == 1)
    }

    @Test("Changed assets retain their dark colours", arguments: [
        ("AnagramOrange", "display-p3", ["red": "0.949", "green": "0.667", "blue": "0.412", "alpha": "1.000"]),
        ("AnagramGaveUp", "display-p3", ["red": "0.949", "green": "0.460", "blue": "0.310", "alpha": "1.000"]),
        ("AnagramSurface", "srgb", ["red": "0.25", "green": "0.17", "blue": "0.13", "alpha": "1.000"]),
        ("AnagramHomeCardBackground", "srgb", ["red": "0.967", "green": "0.434", "blue": "0.040", "alpha": "1.000"]),
        ("AnagramHomeCardForeground", "srgb", ["red": "0.13", "green": "0.07", "blue": "0.03", "alpha": "1.000"]),
        ("AnagramInk", "srgb", ["red": "1.00", "green": "0.93", "blue": "0.85", "alpha": "1.000"]),
        ("TextSecondary", "srgb", ["red": "0.467", "green": "0.467", "blue": "0.467", "alpha": "1.000"])
    ])
    func darkAssetIsUnchanged(name: String, space: String, expected: [String: String]) throws {
        let colors = try loadColors(name)
        let dark = try #require(colors.first {
            ($0["appearances"] as? [[String: String]])?.contains {
                $0["appearance"] == "luminosity" && $0["value"] == "dark"
            } == true
        })
        let color = try #require(dark["color"] as? [String: Any])
        #expect(color["color-space"] as? String == space)
        #expect(color["components"] as? [String: String] == expected)
    }

    private func loadColors(_ name: String) throws -> [[String: Any]] {
        let data = try Data(contentsOf: root.appendingPathComponent("Backword/Resources/Assets.xcassets/\(name).colorset/Contents.json"))
        let asset = try #require(JSONSerialization.jsonObject(with: data) as? [String: Any])
        return try #require(asset["colors"] as? [[String: Any]])
    }

    private func component(_ value: String) throws -> Double {
        if value.hasPrefix("0x") {
            return Double(try #require(Int(value.dropFirst(2), radix: 16))) / 255
        }
        return try #require(Double(value))
    }
}
