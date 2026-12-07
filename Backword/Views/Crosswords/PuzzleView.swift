import SwiftUI

struct PuzzleView: View {
    @StateObject var viewModel: GameViewModel
    @EnvironmentObject var statsService: StatsService
    @EnvironmentObject var storeService: StoreService
    @EnvironmentObject var adService: AdService
    @EnvironmentObject var ratingService: OverallRatingService
    @EnvironmentObject var appReviewPromptService: AppReviewPromptService
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) var sizeClass
    @ScaledMetric private var buttonWidth: CGFloat = 60
    @State private var showPaywall = false
    @State private var showHintConfirmation = false
    @State private var showCrosswordStats = false
    @State private var layoutKeyboardHeight: CGFloat = 0
    @State private var shouldPopAfterCompletionSheet = false
    @State private var isRewardedAdRequestInFlight = false
    @State private var showGiveUpConfirmation = false
    @State private var showInstructions = false
    @State private var showPaywallAfterInstructionsDismiss = false
    private let freeHintLimit = 0

    private var isZoomableGrid: Bool {
        viewModel.puzzle.size > 12
    }

    private var canGiveUp: Bool {
        viewModel.canGiveUp(isProUser: storeService.isProUser)
    }

    private var navigationBar: some View {
        HStack {
            Button {
                dismiss()
            } label: {
                Image(systemName: "chevron.left")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(.appTextPrimary)
                    .padding(.vertical, 8)
            }
            .opacity(viewModel.isZenMode ? 0.2 : 1.0)

            Spacer()

            toolbarButtons
                .opacity(viewModel.isZenMode ? 0.2 : 1.0)
                .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        }
        .padding(.horizontal, AppLayout.screenPadding)
        .padding(.top, 4)
    }
    
    var body: some View {
        ZStack {
            AppBackgroundGradient()
            
            VStack(spacing: 0) {
                navigationBar
                
                // Header
                VStack(spacing: 12) {
                    header
                        .opacity(viewModel.isZenMode ? 0.2 : 1.0)
                    
                    // Clue bar
                    ClueBarView(viewModel: viewModel)
                        .padding(.horizontal, AppLayout.screenPadding)
                        .padding(.bottom, 12)
                }
                
                Spacer(minLength: 8)
                
                ZoomableView(allowsVerticalOverflow: true) {
                    PuzzleGridView(viewModel: viewModel)
                        .padding(.horizontal, AppLayout.screenPadding)
                        .dynamicTypeSize(.medium)
                }
                .overlay(alignment: .bottomTrailing) {
                    if let completionShareResult {
                        PuzzleResultShareButton(result: completionShareResult, compact: true)
                            .padding(10)
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
                
                Spacer(minLength: 8)

                GameScoreProgressBarView(
                    rating: ratingService.rating,
                    category: ratingCategory
                )

                CustomKeyboardView { text in
                    Task { @MainActor in
                        if let char = text.uppercased().first,
                           char.isLetter {
                            viewModel.enterLetter(char)
                        }
                    }
                } onDelete: {
                    Task { @MainActor in
                        viewModel.deleteLetter()
                    }
                }
            }
            .padding(.bottom, layoutKeyboardHeight)
        }
        .ignoresSafeArea(.keyboard)
        .toolbar(.hidden, for: .navigationBar)
        .enableSwipeBack()
        .onAppear {
            ratingService.refresh()
            recordLiveScore()
            showInstructionsTipOnFirstLaunch()
        }
        .modifier(ActivePlayTimingModifier(
            isPlayable: viewModel.progress.activePlayMilliseconds != nil
                && !viewModel.progress.isComplete && !viewModel.showClueList && !showPaywall
                && !showCrosswordStats && !showInstructions && !showGiveUpConfirmation
                && !showHintConfirmation && !adService.isPresentingFullScreenAd,
            setRunning: viewModel.setActivePlayRunning
        ))
        .modifier(GameProgressRefreshModifier(
            game: viewModel.isDailyCrossword ? .dailyCrossword : .weeklyCrossword,
            contentKey: viewModel.puzzle.id,
            canRestore: { viewModel.canRestoreCloudProgress },
            restore: { viewModel.restoreCloudProgress(UserProgress.load(puzzleId: viewModel.puzzle.id)) }
        ))
        .sheet(isPresented: $viewModel.showClueList) {
            ClueListView(viewModel: viewModel)
                .presentationDetents([.medium, .large])
        }
        .dailyGameCompletionSheet(
            isPresented: $viewModel.isComplete,
            onDismiss: {
                if shouldPopAfterCompletionSheet {
                    dismiss()
                }
            }
        ) {
            CompletionView(viewModel: viewModel, shouldPop: $shouldPopAfterCompletionSheet)
                .environmentObject(statsService)
                .environmentObject(storeService)
                .environmentObject(adService)
                .environmentObject(ratingService)
                .environmentObject(appReviewPromptService)
        }
        .sheet(isPresented: $showPaywall) {
            PaywallView()
                .environmentObject(storeService)
        }
        .sheet(isPresented: $showCrosswordStats) {
            CrosswordStatsView(isWeekly: viewModel.puzzle.size > 12, isPro: storeService.isProUser) { showCrosswordStats = false }
                .environmentObject(statsService)
                .environmentObject(ratingService)
        }
        .sheet(
            isPresented: $showInstructions,
            onDismiss: {
                showPaywallAfterInstructionsIfNeeded()
            }
        ) {
            instructionsSheet
        }
        .alert("Use a hint?", isPresented: $showHintConfirmation) {
            Button("Cancel", role: .cancel) {}
            if requiresRewardedAd {
                Button("Watch ad for hint") { requestRewardedHint() }
                Button("View Pro") { showPaywall = true }
            } else {
                Button("Reveal clue") { viewModel.useHint() }
            }
        } message: {
            Text(GameViewModel.hintConfirmationMessage(hintsUsed: viewModel.progress.hintsUsed))
        }
        .alert("Give up?", isPresented: $showGiveUpConfirmation) {
            Button("Cancel", role: .cancel) {}
            Button("Reveal Answers", role: .destructive) {
                viewModel.giveUp(displayScore: giveUpDisplayScore)
            }
        } message: {
            Text("This will reveal and lock every answer for this puzzle.")
        }
        .navigationBarBackButtonHidden(true)
        .onChange(of: viewModel.currentScore) { _, _ in
            recordLiveScore()
        }
        .onDisappear {
            DailyCrosswordInstructionsTip.actionCompleted = false
            // Ensure metadata is saved for rating backfill
            if viewModel.progress.puzzleDate == nil {
                viewModel.progress.puzzleDate = viewModel.puzzle.date
                viewModel.progress.totalClues = viewModel.puzzle.clues.count
                viewModel.progress.isWeekly = viewModel.puzzle.size > 12
                viewModel.progress.save()
            }
            guard !viewModel.hasGivenUp else { return }
            // Record partial or complete progress whenever the user leaves the puzzle
            let completed = viewModel.progress.completedClueIds.count
            let total = viewModel.puzzle.clues.count
            let date = viewModel.puzzle.date
            let hintsUsed = viewModel.progress.hintsUsed
            if viewModel.puzzle.size > 12 {
                ratingService.recordWeeklyCrossword(completedClues: completed, totalClues: total, date: date, hintsUsed: hintsUsed)
            } else {
                ratingService.recordDailyCrossword(completedClues: completed, totalClues: total, date: date, hintsUsed: hintsUsed)
            }
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
    }

    private func showInstructionsTipOnFirstLaunch() {
        guard viewModel.shouldShowDailyCrosswordOnboarding else { return }
        DailyCrosswordInstructionsTip.actionCompleted = true
        viewModel.markDailyCrosswordOnboardingSeen()
    }

    private var ratingCategory: RatingGameCategory {
        viewModel.puzzle.size > 12 ? .weeklyCrossword : .dailyCrossword
    }

    private var completionShareResult: PuzzleShareResult? {
        guard viewModel.progress.isComplete else { return nil }
        return PuzzleShareResult.crossword(
            puzzle: viewModel.puzzle,
            progress: viewModel.progress,
            stats: statsService.stats,
            rating: ratingService.rating,
            isPro: storeService.isProUser
        )
    }

    private func recordLiveScore() {
        guard !viewModel.hasGivenUp else { return }

        let completed = viewModel.progress.completedClueIds.count
        let total = viewModel.puzzle.clues.count
        let date = viewModel.puzzle.date
        let hintsUsed = viewModel.progress.hintsUsed

        if viewModel.puzzle.size > 12 {
            ratingService.recordWeeklyCrossword(
                completedClues: completed,
                totalClues: total,
                date: date,
                hintsUsed: hintsUsed
            )
        } else {
            ratingService.recordDailyCrossword(
                completedClues: completed,
                totalClues: total,
                date: date,
                hintsUsed: hintsUsed
            )
        }
    }

    private func showPaywallAfterInstructionsIfNeeded() {
        guard showPaywallAfterInstructionsDismiss else { return }
        showPaywallAfterInstructionsDismiss = false
        DispatchQueue.main.async {
            showPaywall = true
        }
    }

    private func requestRewardedHint() {
        guard !isRewardedAdRequestInFlight, let clueID = viewModel.activeClue?.id else { return }
        isRewardedAdRequestInFlight = true
        adService.showRewardedAd { result in
            isRewardedAdRequestInFlight = false
            switch result {
            case .earnedReward, .unavailable, .failedToPresent:
                guard viewModel.activeClue?.id == clueID, viewModel.needsHintConfirmation else { return }
                viewModel.grantRewardedHint()
            case .dismissedWithoutReward:
                break
            }
        }
    }

    // MARK: - Header

    private var header: some View {
        VStack(spacing: 2) {
            ZStack {
                Text(PuzzleHeaderContent.issueLabel(for: viewModel.puzzle.puzzleNumber))
                    .font(AppFont.caption())
                    .foregroundColor(.appTextSecondary)
                    .tracking(1)
                    .opacity(viewModel.showAlreadyAnswered ? 0 : 1)

                Text("Already answered")
                    .font(AppFont.caption())
                    .foregroundColor(.appAccent)
                    .tracking(1)
                    .opacity(viewModel.showAlreadyAnswered ? 1 : 0)
            }
            .animation(.easeInOut(duration: 0.4), value: viewModel.showAlreadyAnswered)
        }
        .padding(.top, 8)
    }

    // MARK: - Toolbar

    private var appLayout: AppLayout {
        AppLayout(sizeClass: sizeClass)
    }

    @ViewBuilder
    private var toolbarButtons: some View {
        getHintButton

        if canGiveUp {
            Button {
                showGiveUpConfirmation = true
            } label: {
                Image(systemName: "flag.fill")
                    .font(AppFont.body(appLayout.iconGlyphSize))
                    .frame(width: appLayout.iconSize)
                    .foregroundColor(.white)
                    .shadow(color: .black.opacity(0.7), radius: 1)
            }
            .accessibilityLabel("Give up")
        }

        Button {
            showCrosswordStats = true
        } label: {
            Image(systemName: "brain.head.profile")
                .font(AppFont.body(appLayout.iconGlyphSize))
                .frame(width: appLayout.iconSize)
                .foregroundColor(.appTextPrimary)
        }

        Button {
            viewModel.showClueList = true
        } label: {
            Image(systemName: "list.bullet")
                .font(AppFont.body(appLayout.iconGlyphSize))
                .frame(width: appLayout.iconSize)
                .foregroundColor(.appTextPrimary)
        }

        if viewModel.puzzle.supportsInstructions {
            Button {
                showInstructions = true
            } label: {
                Image(systemName: "info.circle")
                    .font(AppFont.body(appLayout.iconGlyphSize))
                    .frame(width: appLayout.iconSize)
                    .foregroundColor(.appTextPrimary)
            }
            .accessibilityLabel("How to play")
            .popoverTip(DailyCrosswordInstructionsTip())
        }
    }

    private var requiresRewardedAd: Bool {
        !GameViewModel.canUseHintWithoutRewardedBanner(
            isProUser: storeService.isProUser,
            activeClueIsHinted: viewModel.activeClueIsHinted,
            hintedClueCount: viewModel.progress.hintedClueIds.count,
            freeHintLimit: freeHintLimit,
            adBonusHints: viewModel.adBonusHints,
            rewardedAdsEnabled: adService.adsEnabled
        )
    }

    private var getHintButton: some View {
        GameHintToolbarButton(
            title: requiresRewardedAd ? "Get hint" : "Hint",
            isRevealed: viewModel.activeClueIsHinted
        ) {
            if viewModel.needsHintConfirmation {
                showHintConfirmation = true
            } else {
                viewModel.useHint()
            }
        }
        .disabled(isRewardedAdRequestInFlight || viewModel.progress.isComplete)
    }

    private var instructionsSheet: some View {
        NavigationStack {
            DailyCrosswordInstructionsContentView(isProUser: storeService.isProUser) {
                showPaywallAfterInstructionsDismiss = true
                showInstructions = false
            }
                .navigationTitle("How to Play")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button {
                            showInstructions = false
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .foregroundColor(.appTextSecondary)
                        }
                    }
                }
                .toolbarBackground(Color.appBackground, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
        }
        .presentationDetents([.fraction(0.85)])
        .presentationDragIndicator(.visible)
    }

    private var giveUpDisplayScore: Int {
        savedReleaseDateScore ?? viewModel.currentScore
    }

    private var savedReleaseDateScore: Int? {
        ratingService.rating.dailyScores
            .first { $0.date == viewModel.puzzle.date }
            .flatMap { day in
                viewModel.puzzle.size > 12 ? day.weeklyCrossword : day.dailyCrossword
            }
    }
}

enum PuzzleHeaderContent {
    static func issueLabel(for puzzleNumber: Int) -> String {
        "#\(puzzleNumber)"
    }
}

#Preview {
    NavigationStack {
        PuzzleView(viewModel: GameViewModel(puzzle: .sample))
            .environmentObject(AccountService())
            .environmentObject(StatsService())
            .environmentObject(StoreService())
            .environmentObject(AdService())
            .environmentObject(OverallRatingService())
            .environmentObject(AppReviewPromptService())
    }
}

#Preview {
    NavigationStack {
        PuzzleView(viewModel: GameViewModel(puzzle: .sample13x13))
            .environmentObject(AccountService())
            .environmentObject(StatsService())
            .environmentObject(StoreService())
            .environmentObject(AdService())
            .environmentObject(OverallRatingService())
            .environmentObject(AppReviewPromptService())
    }
}
