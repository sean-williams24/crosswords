import SwiftUI

struct AdFreeExperienceButtonContent: Equatable {
    let title: String
    let detail: String
    let subtitle: String?
    let systemImage: String
    let isArchiveCard: Bool

    var accessibilityLabel: String {
        [title, detail, subtitle].compactMap { $0 }.joined(separator: ", ")
    }

    static let home = AdFreeExperienceButtonContent(
        title: "ARCHIVE",
        detail: "Unlock the archive for all 5 games",
        subtitle: "Go Pro",
        systemImage: "archivebox",
        isArchiveCard: true
    )

    static let completionArchive = AdFreeExperienceButtonContent(
        title: "ARCHIVE",
        detail: "Play past puzzles for all 5 games",
        subtitle: nil,
        systemImage: "archivebox",
        isArchiveCard: true
    )

    static let adExplainer = AdFreeExperienceButtonContent(
        title: "Ad-free experience",
        detail: "Archive access",
        subtitle: "Go Pro",
        systemImage: "sparkles",
        isArchiveCard: false
    )
}

struct AdFreeExperienceButtonVisibility {
    static func shouldShow(isProUser: Bool, subscriptionStatusLoaded: Bool) -> Bool {
        subscriptionStatusLoaded && !isProUser
    }
}

struct AdFreeExperienceButton: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var colorScheme
    @State private var isAnimating = false

    private enum Layout {
        static let horizontalPadding: CGFloat = 24
        static let verticalPadding: CGFloat = 16
        static let cardHeight: CGFloat = 72
    }

    let content: AdFreeExperienceButtonContent
    let height: CGFloat
    let showDetails: Bool
    let action: () -> Void

    private var isCompletionArchive: Bool { content == .completionArchive }

    init(
        content: AdFreeExperienceButtonContent = .home,
        height: CGFloat = Layout.cardHeight,
        showDetails: Bool = true,
        action: @escaping () -> Void
    ) {
        self.content = content
        self.height = height
        self.showDetails = showDetails
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: content.systemImage)
                    .font(.system(size: 21, weight: .light))
                    .foregroundStyle(Color.appAccent)
                    .frame(width: 38, height: 38)
                    .background(Color.appSurface.opacity(0.26))
                    .clipShape(Circle())
                    .scaleEffect(isAnimating && !reduceMotion ? 1.12 : 1)

                VStack(alignment: .leading, spacing: 3) {
                    Text(content.title)
                        .font(AppFont.clueLabel(13))
                        .foregroundColor(.appTextPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.62)
                        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                        .allowsTightening(true)

                    if showDetails {
                        Text(content.detail)
                            .font(AppFont.caption(12))
                            .foregroundColor(.appTextPrimary)
                            .lineLimit(isCompletionArchive ? nil : 1)
                            .fixedSize(horizontal: false, vertical: isCompletionArchive)
                            .minimumScaleFactor(0.7)
                            .dynamicTypeSize(...(isCompletionArchive ? .accessibility5 : .xxxLarge))
                            .allowsTightening(true)
                    }
                }
                .layoutPriority(2)

                Spacer(minLength: 6)

                if let subtitle = content.subtitle {
                    Text(subtitle)
                        .font(AppFont.clueLabel(10))
                        .foregroundColor(.appAccent)
                        .tracking(0.8)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .allowsTightening(true)
                        .fixedSize(horizontal: true, vertical: false)
                        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
                        .scaleEffect(isAnimating && !reduceMotion ? 1.04 : 0.98)
                        .opacity(isAnimating && !reduceMotion ? 1 : 0.82)
                        .layoutPriority(1)
                }

                if isCompletionArchive {
                    DailyCompletionChevron()
                } else {
                    Image(systemName: "chevron.right")
                        .foregroundStyle(Color.primary)
                }
            }
            .padding(.leading, Layout.horizontalPadding)
            .padding(.trailing, isCompletionArchive ? AppLayout.dailyCompletionChevronInset : Layout.horizontalPadding)
            .padding(.vertical, Layout.verticalPadding)
            .frame(maxWidth: .infinity)
            .frame(height: isCompletionArchive ? nil : height)
            .frame(minHeight: isCompletionArchive ? height : nil)
            .background(
                RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                    .fill(Color.appSurface.opacity(AdFreeExperienceButtonAppearance.backgroundOpacity(
                        for: colorScheme,
                        isArchiveCard: content.isArchiveCard
                    )))
                    .shadow(color: Color.appAccent.opacity(0.16), radius: 10, x: 0, y: 4)
            )
            .overlay {
                if isCompletionArchive {
                    RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                        .strokeBorder(Color.appAccent, lineWidth: AppLayout.homeArchiveBorderWidth)
                        .allowsHitTesting(false)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(content.accessibilityLabel)
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(
                .easeInOut(duration: 1.35)
                    .repeatForever(autoreverses: true)
            ) {
                isAnimating = true
            }
        }
        .onChange(of: reduceMotion) { _, shouldReduceMotion in
            if shouldReduceMotion {
                isAnimating = false
            } else {
                withAnimation(
                    .easeInOut(duration: 1.35)
                        .repeatForever(autoreverses: true)
                ) {
                    isAnimating = true
                }
            }
        }
    }
}

#Preview {
    AdFreeExperienceButton(action: {})
        .padding()
        .background(AppBackgroundGradient())
}
