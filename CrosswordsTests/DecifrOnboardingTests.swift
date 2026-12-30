import Foundation
import Testing
@testable import Backword

@MainActor
@Suite("Decifr first visit")
struct DecifrOnboardingTests {
    private func withDefaults(_ test: (UserDefaults) -> Void) {
        let name = "DecifrOnboardingTests.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        defer { defaults.removePersistentDomain(forName: name) }
        test(defaults)
    }

    @Test("Rules precede the info tip and both acknowledgements persist")
    func firstVisit() {
        withDefaults { defaults in
            let model = DecifrOnboardingViewModel(defaults: defaults)
            #expect(model.begin())
            #expect(!model.begin())
            model.presentInfoTip()
            #expect(!model.showsInfoTip)
            #expect(!defaults.bool(forKey: "Decifr.instructionsSeen"))

            model.rulesDidDismiss()
            model.presentInfoTip()
            #expect(model.showsInfoTip)
            #expect(defaults.bool(forKey: "Decifr.instructionsSeen"))
            model.dismissInfoTip()
            #expect(!model.showsInfoTip)

            let reopened = DecifrOnboardingViewModel(defaults: defaults)
            #expect(!reopened.begin())
            reopened.presentInfoTip()
            #expect(!reopened.showsInfoTip)
        }
    }

    @Test("Leaving before dismissing rules does not acknowledge them")
    func interruptedRules() {
        withDefaults { defaults in
            #expect(DecifrOnboardingViewModel(defaults: defaults).begin())
            #expect(DecifrOnboardingViewModel(defaults: defaults).begin())
        }
    }

    @Test("An undismissed tip can resume without automatically reopening rules")
    func pendingTip() {
        withDefaults { defaults in
            let first = DecifrOnboardingViewModel(defaults: defaults)
            #expect(first.begin())
            first.rulesDidDismiss()
            let reopened = DecifrOnboardingViewModel(defaults: defaults)
            #expect(!reopened.begin())
            reopened.presentInfoTip()
            #expect(reopened.showsInfoTip)
            reopened.dismissInfoTip()
            // Manually reopening rules must not replay the tip.
            reopened.rulesDidDismiss()
            reopened.presentInfoTip()
            #expect(!reopened.showsInfoTip)
        }
    }
}
