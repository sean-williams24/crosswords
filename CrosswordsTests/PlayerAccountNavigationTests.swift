import Testing
@testable import Backword

@Suite("Player account navigation")
struct PlayerAccountNavigationTests {
    @Test("Signed-out account entry opens sign in")
    func signedOutDestination() {
        let destination = AccountPresentationDestination.destination(isSignedIn: false)

        #expect(destination == .signIn)
        #expect(destination.title == "Sign in")
    }

    @Test("Signed-in account entry opens Your Account")
    func signedInDestination() {
        let destination = AccountPresentationDestination.destination(isSignedIn: true)

        #expect(destination == .playerProfile)
        #expect(destination.title == "Your Account")
    }
}
