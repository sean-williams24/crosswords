import AuthenticationServices
import SwiftUI

struct AccountSheet: View {
    @EnvironmentObject private var accountService: AccountService
    @Environment(\.dismiss) private var dismiss
    let initialDestination: AccountPresentationDestination
    var previewsSignIn = false
    var onSignIn: () -> Void = {}

    private var destination: AccountPresentationDestination {
        if initialDestination == .signIn { return .signIn }
        return AccountPresentationDestination.destination(isSignedIn: accountService.isSignedIn)
    }

    var body: some View {
        NavigationStack {
            Group {
                switch destination {
                case .signIn:
                    signedOutScreen
                case .playerProfile:
                    PlayerProfileView()
                }
            }
            .background(Color.appBackground)
            .navigationTitle(destination == .playerProfile ? destination.title : "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { dismiss() } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundColor(.appTextSecondary)
                    }
                }
            }
        }
        .onChange(of: accountService.isSignedIn, initial: true) { wasSignedIn, isSignedIn in
            guard !previewsSignIn,
                  initialDestination.shouldDismissAfterSignIn(wasSignedIn: wasSignedIn, isSignedIn: isSignedIn)
            else { return }
            onSignIn()
            dismiss()
        }
    }

    private var signedOutScreen: some View {
        VStack(spacing: 0) {
            GeometryReader { geometry in
                ScrollView {
                    VStack(alignment: .leading, spacing: AppLayout.screenPadding) {
                        signedOutLogo

                        Spacer(minLength: 0)

                        signedOutInformation

                        Spacer(minLength: 0)
                    }
                    .frame(
                        maxWidth: .infinity,
                        minHeight: max(0, geometry.size.height - (AppLayout.screenPadding * 2))
                    )
                    .padding(AppLayout.screenPadding)
                }
            }

            signInActions
                .padding(AppLayout.screenPadding)
        }
    }

    private var signedOutLogo: some View {
        IntervlsCoralLogo()
            .frame(maxWidth: AppLayout.brandAccountLogoWidth)
            .frame(maxWidth: .infinity)
            .accessibilityHidden(true)
    }

    private var signedOutInformation: some View {
        VStack(alignment: .leading, spacing: 18) {
            AccountSignInIntroduction()

            benefits

            Text("If you use Apple’s Hide My Email, use Apple to sign in on every device.")
                .font(AppFont.caption())
                .foregroundColor(.appTextSecondary)
        }
    }

    private var signInActions: some View {
        VStack(spacing: 18) {
            if let error = accountService.signInError {
                signInErrorAlert(error)
            }

            AppleSignInButton(isLoading: accountService.isLoading) { result in
                guard case .success(let authorization) = result else {
                    if case .failure(let error) = result {
                        accountService.recordAppleSignInFailure(error)
                    }
                    return
                }
                guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                      let tokenData = credential.identityToken,
                      let token = String(data: tokenData, encoding: .utf8) else {
                    accountService.recordAppleSignInFailure()
                    return
                }
                Task {
                    _ = await accountService.signInWithApple(
                        idToken: token,
                        fullName: credential.fullName
                    )
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 44)

            GoogleSignInButton(isLoading: accountService.isLoading) {
                Task {
                    _ = await accountService.signInWithGoogle()
                }
            }

            Button(AccountSheetGuestAccessPresentation.actionTitle) {
                dismiss()
            }
            .font(AppFont.body(16))
            .foregroundColor(.appTextPrimary)
        }
    }

    private func signInErrorAlert(_ error: AccountSignInError) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "exclamationmark.circle.fill")
                .font(.title3)
                .foregroundColor(.appGaveUp)
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 3) {
                Text(error.title)
                    .font(AppFont.body(15))
                    .foregroundColor(.appTextPrimary)
                Text(error.message)
                    .font(AppFont.caption())
                    .foregroundColor(.appTextSecondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(Color.appGaveUp.opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        .accessibilityElement(children: .combine)
    }

    private var benefits: some View {
        VStack(alignment: .leading, spacing: 12) {
            benefit("arrow.triangle.2.circlepath", "Continue a game on another device or the web.")
            benefit("chart.bar.fill", "Keep your stats, streaks, and score history safe.")
            benefit("crown.fill", "Keep your verified Pro access connected to Intervls.")
        }
    }

    private func benefit(_ icon: String, _ text: String) -> some View {
        Label(text, systemImage: icon)
            .font(AppFont.body(15))
            .foregroundColor(.appTextPrimary)
    }
}

enum AccountSheetGuestAccessPresentation {
    static let pageTitle = "Sign in or create an account"
    static let actionTitle = "Play as guest"
}

enum AccountEntitlementPresentation {
    static let linkedElsewhereExplanation =
        "This App Store subscription is linked to another Intervls account, so it is not shared with this account or on the web."

    static func linkedPurchaseErrorMessage(_ message: String) -> String? {
        switch message {
        case "This purchase belongs to a different Backword account.",
             "This purchase belongs to a different Intervls account.",
             "This subscription is already linked to another Backword account.",
             "This subscription is already linked to another Intervls account.":
            return message.replacingOccurrences(of: "Backword", with: AppBrand.name)
        default:
            return nil
        }
    }
}
