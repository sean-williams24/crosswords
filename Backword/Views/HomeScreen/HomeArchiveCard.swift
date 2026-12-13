import SwiftUI

struct HomeArchiveCard: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.homeCardFillsProposedHeight) private var fillsProposedHeight

    let isProUser: Bool
    var usesBannerLayout = false
    let openArchive: () -> Void

    var body: some View {
        Button(action: openArchive) {
            Group {
                if usesBannerLayout {
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: AppLayout.screenPadding) {
                            title.fixedSize()
                            description.fixedSize()
                        }
                        stackedContent
                    }
                } else {
                    stackedContent
                }
            }
            .multilineTextAlignment(.center)
            .padding(AppLayout.screenPadding)
            .frame(
                maxWidth: .infinity,
                minHeight: usesBannerLayout ? AppLayout.minimumTouchTarget : AppLayout(sizeClass: sizeClass).cardHeight,
                maxHeight: fillsProposedHeight && !usesBannerLayout ? .infinity : nil,
                alignment: usesBannerLayout ? .leading : .center
            )
            .background(Color.appSurface)
            .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
            .overlay {
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                    .strokeBorder(Color.homeArchiveBorder, lineWidth: AppLayout.homeArchiveBorderWidth)
            }
            .contentShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(HomeTabBarItemContent.archive(isProUser: isProUser).accessibilityLabel)
        .accessibilityHint("Unlock the full archive for all six games")
    }

    private var stackedContent: some View {
        VStack(spacing: AppLayout.homeArchiveContentSpacing) {
            title
            description
        }
    }

    private var title: some View {
        HStack(spacing: AppLayout.homeArchiveContentSpacing) {
            Image(systemName: "archivebox")
                .foregroundStyle(Color.appAccent)
            Text("ARCHIVE")
                .foregroundStyle(Color.appTextPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.35)
        }
        .font(AppFont.clueLabel(AppLayout.homeArchiveTitleSize))
    }

    private var description: some View {
        Text("Unlock the full archive for all six games")
            .font(AppFont.caption())
            .foregroundStyle(Color.appTextSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
