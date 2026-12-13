//  StatusLabelView.swift

import SwiftUI

struct StatusLabelView: View {
    @ScaledMetric(relativeTo: .caption) private var iconHeight = AppLayout.homeCardBadgeFontSize
    let status: PuzzleStatus
    var textStyle: StatusLabelTextStyle = .statusColor
    var backgroundStyle: StatusLabelBackgroundStyle = .status
    var borderStyle: HomeCardBadgeBorderStyle = .none
    var backgroundTint: Color? = nil
    var completionColor: Color? = nil
    var foregroundOverride: Color? = nil

    private var completionForeground: Color? {
        status.usesWhiteCheckmark ? completionColor : nil
    }

    var labelForeground: Color {
        foregroundOverride ?? completionForeground ?? textStyle.color(for: status)
    }

    var iconForeground: Color? {
        foregroundOverride ?? completionForeground
    }

    var badgeBackground: Color {
        if let backgroundTint { return backgroundTint.opacity(0.12) }
        if let completionForeground { return completionForeground.opacity(0.12) }
        switch backgroundStyle {
        case .status: return status.backgroundColor
        case .inProgress: return PuzzleStatus.inProgress.backgroundColor
        }
    }

    var body: some View {
        HStack(spacing: 4) {
            statusIcon
                .frame(height: iconHeight)
            Text(status.label)
                .font(AppFont.clueLabel(AppLayout.homeCardBadgeFontSize))
                .foregroundColor(labelForeground)
        }
        .padding(.horizontal, AppLayout.homeCardBadgeHorizontalPadding)
        .padding(.vertical, AppLayout.homeCardBadgeVerticalPadding)
        .background(badgeBackground)
        .cornerRadius(AppLayout.cardCornerRadius)
        .overlay(border)
    }

    @ViewBuilder
    private var statusIcon: some View {
        if let iconForeground {
            Image(systemName: status.icon)
                .font(.caption2)
                .foregroundColor(iconForeground)
        } else if status.usesWhiteCheckmark {
            ZStack {
                Image(systemName: "circle.fill")
                    .foregroundColor(status.color)
                Image(systemName: "checkmark")
                    .font(.system(size: 7, weight: .bold))
                    .foregroundColor(.white)
            }
            .font(.caption2)
        } else {
            Image(systemName: status.icon)
                .font(.caption2)
                .foregroundColor(status.color)
        }
    }

    @ViewBuilder
    private var border: some View {
        switch borderStyle {
        case .none:
            EmptyView()
        case .white:
            RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                .strokeBorder(Color.appSurface, lineWidth: 1)
                .environment(\.colorScheme, .light)
        }
    }
}

enum StatusLabelBackgroundStyle: Equatable {
    case status
    case inProgress
}

enum StatusLabelTextStyle: Equatable {
    case statusColor
    case primary

    func color(for status: PuzzleStatus) -> Color {
        switch self {
        case .statusColor:
            return status.color
        case .primary:
            return .appTextPrimary
        }
    }
}

#Preview {
    VStack(spacing: 12) {
        StatusLabelView(status: .notStarted)
        StatusLabelView(status: .inProgress)
        StatusLabelView(status: .completedOnTime)
        StatusLabelView(status: .completedLate)
    }
}
