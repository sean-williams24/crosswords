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

    @Test("Creating a session closes the sign-in sheet")
    func successfulSignIn() {
        let destination = AccountPresentationDestination.signIn

        #expect(destination.shouldDismissAfterSignIn(wasSignedIn: false, isSignedIn: true))
        #expect(destination.shouldDismissAfterSignIn(wasSignedIn: true, isSignedIn: true))
    }

    @Test("Sign-in stays open while the player is signed out")
    func noSession() {
        #expect(!AccountPresentationDestination.signIn.shouldDismissAfterSignIn(
            wasSignedIn: false,
            isSignedIn: false
        ))
    }

    @Test("Opening Your Account with an active session keeps the sheet open")
    func existingSession() {
        #expect(!AccountPresentationDestination.playerProfile.shouldDismissAfterSignIn(
            wasSignedIn: true,
            isSignedIn: true
        ))
    }
}
