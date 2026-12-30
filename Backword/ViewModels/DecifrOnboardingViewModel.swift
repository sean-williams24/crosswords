import Combine
import Foundation

@MainActor
final class DecifrOnboardingViewModel: ObservableObject {
    @Published private(set) var showsInfoTip = false
    @Published private(set) var instructionsSeen: Bool
    private let defaults: UserDefaults
    private var didBegin = false
    private var awaitingRulesDismissal = false

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        instructionsSeen = defaults.bool(forKey: "Decifr.instructionsSeen")
    }

    func begin() -> Bool {
        guard !didBegin else { return false }
        didBegin = true
        awaitingRulesDismissal = !instructionsSeen
        return awaitingRulesDismissal
    }

    func rulesDidDismiss() {
        guard awaitingRulesDismissal else { return }
        awaitingRulesDismissal = false
        defaults.set(true, forKey: "Decifr.instructionsSeen")
        instructionsSeen = true
    }

    func presentInfoTip() {
        guard didBegin, !awaitingRulesDismissal,
              instructionsSeen,
              !defaults.bool(forKey: "Decifr.infoTipSeen") else { return }
        showsInfoTip = true
    }

    func dismissInfoTip() {
        guard showsInfoTip else { return }
        showsInfoTip = false
        defaults.set(true, forKey: "Decifr.infoTipSeen")
    }
}
