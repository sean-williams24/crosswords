import SwiftUI

struct PlayerProfileView: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var accountService: AccountService
    @EnvironmentObject private var storeService: StoreService
    @State private var isSigningOut = false
    @ScaledMetric(relativeTo: .body) private var proLogoWidth = RatingAccountProStatusPresentation.logoWidth
    @ScaledMetric(relativeTo: .body) private var proLogoHeight = RatingAccountProStatusPresentation.logoHeight

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: AppLayout.screenPadding) {
                accountSummary
                Divider()
                signOutButton
            }
            .padding(AppLayout.screenPadding)
        }
    }

    private var signOutButton: some View {
        Button {
            isSigningOut = true
            Task {
                defer { isSigningOut = false }
                await accountService.signOut()
                if !accountService.isSignedIn {
                    dismiss()
                }
            }
        } label: {
            Text("Sign Out")
                .frame(maxWidth: .infinity, minHeight: AppLayout.minimumTouchTarget)
        }
        .buttonStyle(.bordered)
        .font(AppFont.body())
        .foregroundColor(.appTextPrimary)
        .disabled(isSigningOut)
    }

    private var accountSummary: some View {
        VStack(alignment: .leading, spacing: 14) {
            Button {
                Task { await accountService.refreshAccountData() }
            } label: {
                VStack(alignment: .leading, spacing: 14) {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(accountService.email ?? "Signed in")
                                .font(AppFont.caption(15))
                                .foregroundColor(.appTextPrimary)
                            Text(AccountSyncPresentation.statusText(isSyncing: accountService.isSyncing))
                                .font(AppFont.caption())
                                .foregroundColor(.appTextSecondary)
                        }

                        Spacer(minLength: 10)

                        if accountService.isSyncing {
                            ProgressView()
                                .controlSize(.regular)
                                .tint(.appAccent)
                                .accessibilityLabel(AccountSyncPresentation.spinnerAccessibilityLabel)
                        }

                        Spacer(minLength: 0)
                    }
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.appSurface)
                    .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))

                    if let errorMessage = accountService.errorMessage {
                        Text(errorMessage)
                            .font(AppFont.caption())
                            .foregroundColor(.appGaveUp)
                    }
                }
            }
            .buttonStyle(.plain)
            .contentShape(Rectangle())

            proStatus
        }
    }

    @ViewBuilder
    private var proStatus: some View {
        if accountService.isProUser {
            proStatusRow(
                RatingAccountProStatusPresentation.activeAccountTitle,
                accessibilityLabel: RatingAccountProStatusPresentation.activeAccountAccessibilityLabel,
                isActive: true
            )
        } else if storeService.hasStoreKitPro && accountService.localProLinkedElsewhere {
            VStack(alignment: .leading, spacing: 6) {
                proStatusRow(
                    RatingAccountProStatusPresentation.activePhoneTitle,
                    accessibilityLabel: RatingAccountProStatusPresentation.activePhoneAccessibilityLabel,
                    isActive: true
                )
                Text(AccountEntitlementPresentation.linkedElsewhereExplanation)
                    .font(AppFont.caption())
                    .foregroundColor(.appTextSecondary)
            }
        } else {
            proStatusRow("No account-linked Pro subscription", isActive: false)
        }
    }

    private func proStatusRow(_ title: String, accessibilityLabel: String? = nil, isActive: Bool) -> some View {
        HStack(alignment: .center, spacing: 10) {
            Image(RatingAccountProStatusPresentation.logoName)
                .resizable()
                .scaledToFit()
                .frame(width: proLogoWidth, height: proLogoHeight, alignment: .center)
                .grayscale(isActive ? 0 : RatingAccountProStatusPresentation.inactiveGrayscale)
                .opacity(isActive ? 1 : RatingAccountProStatusPresentation.inactiveOpacity)
                .offset(y: 2)
                .padding(.trailing, RatingAccountProStatusPresentation.logoTrailingAdjustment)

            Text(title)
        }
        .font(AppFont.body(15))
        .foregroundColor(isActive ? .appAccent : .appTextSecondary)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityLabel ?? title)
    }
}

enum RatingAccountProStatusPresentation {
    static let activeAccountTitle = "is active for this account"
    static let activeAccountAccessibilityLabel = "Pro is active for this account"
    static let activePhoneTitle = "is active on this iPhone"
    static let activePhoneAccessibilityLabel = "Pro is active on this iPhone"
    static let logoName = "Pro"
    static let logoWidth: CGFloat = 52
    static let logoHeight: CGFloat = 28
    static let logoTrailingAdjustment: CGFloat = -14
    static let inactiveGrayscale: Double = 1
    static let inactiveOpacity: Double = 0.45
}

enum AccountSyncPresentation {
    static let syncingStatusText = "Syncing your games…"
    static let syncedStatusText = "Progress and stats are synced - Tap to sync again"
    static let spinnerAccessibilityLabel = "Syncing your games"

    static func statusText(isSyncing: Bool) -> String {
        isSyncing ? syncingStatusText : syncedStatusText
    }
}
