import SwiftUI

struct AccountSignInIntroduction: View {
    var body: some View {
        VStack(alignment: .leading, spacing: AppLayout.accountSignInIntroductionSpacing) {
            Text(AccountSheetGuestAccessPresentation.pageTitle)
                .font(AppFont.header(18))
                .foregroundColor(.appTextHeading)
                .frame(maxWidth: .infinity)

            Text("Play as a guest whenever you like, or create an account to:")
                .font(AppFont.body(16))
                .foregroundColor(.appTextPrimary)
        }
    }
}
