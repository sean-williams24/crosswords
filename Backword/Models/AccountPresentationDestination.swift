enum AccountPresentationDestination: Equatable {
    case signIn
    case playerProfile

    var title: String {
        switch self {
        case .signIn: "Sign in"
        case .playerProfile: "Your Account"
        }
    }

    static func destination(isSignedIn: Bool) -> Self {
        isSignedIn ? .playerProfile : .signIn
    }
}
