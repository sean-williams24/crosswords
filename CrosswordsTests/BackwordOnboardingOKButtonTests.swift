import Testing
@testable import Backword

@MainActor
@Suite("Backword onboarding OK button")
struct BackwordOnboardingOKButtonTests {
    @Test("Only the front card's OK button pulses, and only with Reduce Motion off",
          arguments: [true, false], [true, false])
    func pulseAnimation(isTopCard: Bool, reduceMotion: Bool) {
        let animation = BackwordOnboardingOKButton.pulseAnimation(
            isTopCard: isTopCard,
            reduceMotion: reduceMotion
        )

        #expect((animation != nil) == (isTopCard && !reduceMotion))
    }
}
