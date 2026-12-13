import Foundation
import Testing

@Suite("Paused advertising privacy configuration")
struct AdPrivacyConfigurationTests {
    private var repository: URL {
        URL(fileURLWithPath: #filePath).resolvingSymlinksInPath()
            .deletingLastPathComponent().deletingLastPathComponent()
    }

    @Test("The app plist omits the tracking permission description")
    func appPlistOmitsTrackingPermission() throws {
        let data = try Data(contentsOf: repository.appendingPathComponent("Backword/Info.plist"))
        let plist = try #require(PropertyListSerialization.propertyList(
            from: data, format: nil
        ) as? [String: Any])
        #expect(plist["NSUserTrackingUsageDescription"] == nil)
    }

    @Test("No Xcode configuration injects a tracking permission description")
    func buildSettingsOmitTrackingPermission() throws {
        let data = try Data(contentsOf: repository.appendingPathComponent("Backword.xcodeproj/project.pbxproj"))
        let project = try #require(PropertyListSerialization.propertyList(
            from: data, format: nil
        ) as? [String: Any])
        let objects = try #require(project["objects"] as? [String: [String: Any]])
        let configurations = objects.values.filter { $0["isa"] as? String == "XCBuildConfiguration" }
        #expect(!configurations.isEmpty)
        for configuration in configurations {
            let settings = try #require(configuration["buildSettings"] as? [String: Any])
            #expect(settings["INFOPLIST_KEY_NSUserTrackingUsageDescription"] == nil)
        }
    }
}
