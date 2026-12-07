enum AccountPresentationDestination: Identifiable {
    case signIn
    case playerProfile

    var id: Self { self }

    var title: String {
        switch self {
        case .signIn: "Sign in"
        case .playerProfile: "Your Account"
        }
    }

    static func destination(isSignedIn: Bool) -> Self {
        isSignedIn ? .playerProfile : .signIn
    }

    func shouldDismissAfterSignIn(wasSignedIn: Bool, isSignedIn: Bool) -> Bool {
        isSignedIn && (self == .signIn || !wasSignedIn)
    }
}
