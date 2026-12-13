import Foundation
import Testing

@Suite("Stats Home bar colours")
struct StatsHomeBarColorTests {
    @Test("Light footer text matches primary text")
    func lightForeground() throws {
        #expect(try components(named: "StatsHomeBarForeground", dark: false)
            == components(named: "TextPrimary", dark: false))
    }

    @Test("Dark footer text retains the previous secondary text colour")
    func darkForeground() throws {
        #expect(try components(named: "StatsHomeBarForeground", dark: true)
            == components(named: "TextSecondary", dark: true))
    }

    @Test("Light footer text has strong contrast against sheet backgrounds",
          arguments: ["Background", "Surface"])
    func lightContrast(background: String) throws {
        let foreground = try components(named: "StatsHomeBarForeground", dark: false)
        let surface = try components(named: background, dark: false)
        #expect(foreground[3] == 1)
        let lighter = max(luminance(foreground), luminance(surface))
        let darker = min(luminance(foreground), luminance(surface))
        #expect((lighter + 0.05) / (darker + 0.05) >= 7)
    }

    private func luminance(_ components: [Double]) -> Double {
        zip(components.prefix(3), [0.2126, 0.7152, 0.0722]).reduce(0) { sum, channel in
            let value = channel.0
            let linear = value <= 0.04045 ? value / 12.92 : pow((value + 0.055) / 1.055, 2.4)
            return sum + linear * channel.1
        }
    }

    private func components(named name: String, dark: Bool) throws -> [Double] {
        let url = URL(fileURLWithPath: #filePath)
            .resolvingSymlinksInPath()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("Backword/Resources/Assets.xcassets/\(name).colorset/Contents.json")
        let asset = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        let colors = try #require(asset["colors"] as? [[String: Any]])
        let entry = try #require(colors.first { entry in
            let appearances = entry["appearances"] as? [[String: String]]
            let isDark = appearances?.contains {
                $0["appearance"] == "luminosity" && $0["value"] == "dark"
            } == true
            return dark ? isDark : appearances == nil
        })
        let color = try #require(entry["color"] as? [String: Any])
        let values = try #require(color["components"] as? [String: String])
        return try ["red", "green", "blue", "alpha"].map { key in
            let value = try #require(values[key])
            return try #require(Double(value))
        }
    }
}
