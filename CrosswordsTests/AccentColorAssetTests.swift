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
