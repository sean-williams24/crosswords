//  DailyCrosswordCard.swift

import SwiftUI

enum HomeCardStreakLayout {
    static let streakButtonEdgeInset: CGFloat = 12
}

struct DailyCrosswordCard: View {
    @Environment(\.horizontalSizeClass) var sizeClass
    @Environment(\.colorScheme) private var systemColorScheme
    @Environment(\.homeCardUsesVerticalPreview) private var usesVerticalPreview
    @EnvironmentObject private var statsService: StatsService
    @ObservedObject var viewModel: HomeViewModel
    var showDailyCrossword: () -> Void

    private var appLayout: AppLayout {
        AppLayout(sizeClass: sizeClass)
    }

    var body: some View {
        switch viewModel.state {
        case .failed:
            failedButton
        case .loading:
            content
        case .success:
            Button {
                showDailyCrossword()
            } label: {
                content
            }
        }
    }

    private var failedButton: some View {
        Button {
            Task {
                await viewModel.loadTodaysPuzzle()
            }
        } label: {
            content
        }
    }

    private var content: some View {
        HomeGamePreviewCard(game: .quickCrossword, minimumHeight: appLayout.cardHeight,
                            score: viewModel.state == .success ? viewModel.dailyCrosswordScore : nil,
                            appColorScheme: systemColorScheme) {
            identityView
        } issue: {
            issueLabel
        } status: {
            statusView
        } streak: {
            StreakButton(streak: statsService.stats.liveCurrentStreak, borderStyle: badgeBorderStyle,
                         foregroundColor: .homeCardBadgeForeground(for: systemColorScheme))
        }
        .environment(\.colorScheme, BackwordAppearance.colorScheme)
        .background(DailyHomeCardBackground(game: .crossword))
        .onAppear {
            viewModel.refreshProgressFromDisk()
        }
    }

    private var identityView: some View {
        Text(usesVerticalPreview ? "QUICK CROSSWORD" : "QUICK\nCROSSWORD")
            .font(AppFont.clueLabel(appLayout.isiPad ? 20 : 16))
            .foregroundColor(.dailyCardTitle)
            .tracking(3)
            .lineLimit(usesVerticalPreview ? 1 : 2)
            .minimumScaleFactor(0.35)
    }

    @ViewBuilder
    private var issueLabel: some View {
        if let issueNumber = viewModel.todaysPuzzle?.puzzleNumber {
            HomeCardIssueNumber(issueNumber: issueNumber)
        }
    }

    @ViewBuilder
    private var statusView: some View {
        if viewModel.state == .loading {
            ProgressView()
        } else if viewModel.todaysPuzzle == nil {
            Text("Failed to fetch today's crossword.\nTap here to try again.")
                .font(AppFont.caption())
                .foregroundColor(.appTextSecondary)
                .fixedSize(horizontal: false, vertical: true)
        } else {
            StatusLabelView(
                status: viewModel.puzzleStatus,
                textStyle: DailyCrosswordCardStatusStyle.textStyle(for: viewModel.puzzleStatus),
                borderStyle: badgeBorderStyle,
                backgroundTint: .appTextPrimary,
                foregroundOverride: .homeCardBadgeForeground(for: systemColorScheme)
            )
        }
    }

    private var badgeBorderStyle: HomeCardBadgeBorderStyle {
        BackwordCardAppearance.badgeBorderStyle(for: systemColorScheme)
    }
}

enum DailyCrosswordCardStatusStyle {
    static func textStyle(for status: PuzzleStatus) -> StatusLabelTextStyle {
        switch status {
        case .inProgress, .gaveUp: return .primary
        default: return .statusColor
        }
    }
}

#Preview {
    DailyCrosswordCard(viewModel: HomeViewModel(puzzleService: PuzzleService(), storeService: StoreService()), showDailyCrossword: {})
        .environmentObject(StatsService())
        .padding()
}
