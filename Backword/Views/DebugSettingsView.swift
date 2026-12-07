#if DEBUG
import SwiftUI
import TipKit
import UIKit

struct DebugSettingsView: View {
    @EnvironmentObject var storeService: StoreService
    @EnvironmentObject var backwordService: BackwordService
    @EnvironmentObject var anagramService: AnagramService
    @EnvironmentObject var midwordService: MidwordService
    @EnvironmentObject var wotdService: WOTDService
    @EnvironmentObject var adService: AdService
    @EnvironmentObject var accountService: AccountService
    @Environment(\.dismiss) private var dismiss

    var homeViewModel: HomeViewModel? = nil
    var canReplayDailyCelebration = false
    var replayDailyCelebration: (() -> Void)? = nil
    var previewDailyCelebration: (() -> Void)? = nil
    var onDailyGameReset: ((String) -> Void)? = nil
    private let settings = AppSettings.shared

    @State private var showResetBackwordConfirmation = false
    @State private var showResetAnagramConfirmation = false
    @State private var showResetMidwordConfirmation = false
    @State private var showResetDailyConfirmation = false
    @State private var showResetWeeklyConfirmation = false
    @State private var showResetUserDefaultsConfirmation = false
    @State private var showPurgeDailyConfirmation = false
    @State private var showPurgeWeeklyConfirmation = false
    @State private var showPurgeBackwordConfirmation = false
    @State private var showPurgeWOTDConfirmation = false
    @State private var showOnboardingResetConfirmation = false
    @State private var showSignInErrorPreview = false

    var body: some View {
        NavigationStack {
            List {
                Section("Playtests") {
                    NavigationLink {
                        SixfoldPracticeView()
                    } label: {
                        Label("Deduce", systemImage: "square.grid.3x3")
                            .font(AppFont.body())
                    }
                }
                if previewDailyCelebration != nil || replayDailyCelebration != nil {
                    Section {
                        if let previewDailyCelebration {
                            Button {
                                previewDailyCelebration()
                                dismiss()
                            } label: {
                                Label("Preview Daily Completion", systemImage: "play.rectangle")
                                    .font(AppFont.body())
                            }
                        }
                        if let replayDailyCelebration {
                            Button {
                                replayDailyCelebration()
                                dismiss()
                            } label: {
                                Label("Replay Daily Completion", systemImage: "sparkles")
                                    .font(AppFont.body())
                            }
                            .disabled(!canReplayDailyCelebration)
                        }
                    } header: {
                        Text("Home")
                    } footer: {
                        Text("Preview uses sample scores. Your saved games and points stay unchanged.")
                    }
                }
                Section("In-App Purchases") {
                    Toggle("Debug Pro Override", isOn: Binding(
                        get: { storeService.debugProOverrideValue ?? storeService.isProUser },
                        set: { storeService.setDebugProUser($0) }
                    ))

                    HStack {
                        Text("Effective Status")
                        Spacer()
                        Text(storeService.isProUser ? "Pro" : "Free")
                            .foregroundColor(.secondary)
                    }

                    HStack {
                        Text("Override")
                        Spacer()
                        Text(debugOverrideDescription)
                            .foregroundColor(.secondary)
                    }

                    Button {
                        storeService.clearDebugProOverride()
                    } label: {
                        Label("Reset Override & Re-check StoreKit", systemImage: "arrow.counterclockwise")
                    }
                    .disabled(!storeService.hasDebugProOverride)

                    Button {
                        storeService.refreshStoreKitStatus()
                    } label: {
                        Label("Refresh StoreKit Status", systemImage: "arrow.clockwise")
                    }
                    .disabled(storeService.hasDebugProOverride)

                    Button {
                        Task { await storeService.dumpStoreKitEntitlements() }
                    } label: {
                        Label("Dump StoreKit Entitlements", systemImage: "doc.text.magnifyingglass")
                    }
                    .disabled(storeService.isDumpingStoreKitEntitlements)

                    if let summary = storeService.storeKitEntitlementDiagnosticSummary {
                        Text(summary)
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }

                    Button(role: .destructive) {
                        guard let windowScene = foregroundWindowScene else { return }
                        Task { await storeService.requestDebugProRefund(in: windowScene) }
                    } label: {
                        Label("Request Sandbox Pro Refund", systemImage: "arrow.uturn.backward.circle")
                    }
                    .disabled(storeService.hasDebugProOverride || storeService.refundRequestInProgress || foregroundWindowScene == nil)

                    if let message = storeService.refundRequestStatusMessage {
                        Text(message)
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }

                    Toggle("Simulate Next Purchase Pending", isOn: Binding(
                        get: { storeService.simulateNextPurchasePending },
                        set: { storeService.setDebugSimulateNextPurchasePending($0) }
                    ))

                    Toggle("Simulate Next Restore Success", isOn: Binding(
                        get: { storeService.simulateNextRestoreOutcome == .restored },
                        set: { storeService.setDebugSimulateNextRestoreOutcome($0 ? .restored : nil) }
                    ))

                    Toggle("Simulate Next Restore Not Found", isOn: Binding(
                        get: { storeService.simulateNextRestoreOutcome == .notFound },
                        set: { storeService.setDebugSimulateNextRestoreOutcome($0 ? .notFound : nil) }
                    ))
                }

                /// Google Ads
                Section("Ads") {
                    Toggle("Ads Enabled", isOn: Binding(
                        get: { adService.debugAdsEnabled },
                        set: { adService.setDebugAdsEnabled($0) }
                    ))
                    Button(role: .destructive) {
                        showResetUserDefaultsConfirmation = true
                    } label: {
                        Label("Reset User Deafults", systemImage: "arrow.counterclockwise")
                    }
                }
                .confirmationDialog(
                    "Reset defaults",
                    isPresented: $showResetUserDefaultsConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        adService.resetUserDefaults()
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("All 3 user defaults values will be reset.")
                }

                Section {
                    Button("Preview Apple Retry") {
                        presentSignInErrorPreview(.apple)
                    }

                    Button("Preview Google Retry") {
                        presentSignInErrorPreview(.google)
                    }

                    Button("Preview Offline Retry") {
                        presentSignInErrorPreview(.offline)
                    }

                    Button("Preview Without Error") {
                        accountService.setDebugSignInErrorPreview(nil)
                        showSignInErrorPreview = true
                    }
                } header: {
                    Text("Sign-In Error Preview")
                } footer: {
                    Text("Opens the sign-in sheet with a local preview only. It does not contact Apple, Google, or Supabase.")
                }

                /// Quick Crossword
                Section("Quick Crossword") {
                    Button {
                        if let vm = homeViewModel, let puzzle = vm.todaysPuzzle {
                            vm.debugFillAllButOne(puzzle: puzzle, isWeekly: false)
                            dismiss()
                        }
                    } label: {
                        Label("Fill All But One Answer", systemImage: "pencil.and.list.clipboard")
                    }
                    .disabled(homeViewModel?.todaysPuzzle == nil)

                    Button(role: .destructive) {
                        showResetDailyConfirmation = true
                    } label: {
                        Label("Reset Quick Puzzle", systemImage: "arrow.counterclockwise")
                    }
                    .disabled(homeViewModel?.todaysPuzzle == nil)
                }
                .confirmationDialog(
                    "Reset Quick Puzzle?",
                    isPresented: $showResetDailyConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        if let vm = homeViewModel, let puzzle = vm.todaysPuzzle {
                            vm.debugResetPuzzle(puzzle: puzzle, isWeekly: false)
                            onDailyGameReset?(puzzle.date)
                        }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("All progress on today's Quick Crossword will be cleared.")
                }

                /// Pro Crossword
                Section("Pro Crossword") {
                    Button {
                        if let vm = homeViewModel, let puzzle = vm.weeklyPuzzle {
                            vm.debugFillAllButOne(puzzle: puzzle, isWeekly: true)
                            dismiss()
                        }
                    } label: {
                        Label("Fill All But One Answer", systemImage: "pencil.and.list.clipboard")
                    }
                    .disabled(homeViewModel?.weeklyPuzzle == nil)

                    Button(role: .destructive) {
                        showResetWeeklyConfirmation = true
                    } label: {
                        Label("Reset Pro Puzzle", systemImage: "arrow.counterclockwise")
                    }
                    .disabled(homeViewModel?.weeklyPuzzle == nil)
                }
                .confirmationDialog(
                    "Reset Pro Puzzle?",
                    isPresented: $showResetWeeklyConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        if let vm = homeViewModel, let puzzle = vm.weeklyPuzzle {
                            vm.debugResetPuzzle(puzzle: puzzle, isWeekly: true)
                        }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("All progress on the current pro crossword will be cleared.")
                }

                /// Backword
                Section("Backword") {
                    Button(role: .destructive) {
                        showResetBackwordConfirmation = true
                    } label: {
                        Label("Reset Today's Backword", systemImage: "arrow.counterclockwise")
                    }
                }
                .confirmationDialog(
                    "Reset Today's Backword?",
                    isPresented: $showResetBackwordConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        if let date = backwordService.todaysWord?.date {
                            BackwordProgress.delete(date: date)
                            onDailyGameReset?(date)
                        }
                        Task { await backwordService.refreshIfNeeded(force: true) }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("Your guesses for today will be cleared and the game will restart.")
                }

                Section("Anagram") {
                    Button(role: .destructive) {
                        showResetAnagramConfirmation = true
                    } label: {
                        Label("Reset Today's Anagram", systemImage: "arrow.counterclockwise")
                    }
                    .disabled(anagramService.todaysPuzzle?.date != ContentReleaseCalendar().dailyDateString)
                }
                .confirmationDialog(
                    "Reset Today's Anagram?",
                    isPresented: $showResetAnagramConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        anagramService.debugResetTodaysProgress()
                        onDailyGameReset?(ContentReleaseCalendar().dailyDateString)
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("Your progress for today's Anagram will be cleared and the game will restart.")
                }

                Section("Midword") {
                    Button(role: .destructive) {
                        showResetMidwordConfirmation = true
                    } label: {
                        Label("Reset Today's Midword", systemImage: "arrow.counterclockwise")
                    }
                    .disabled(midwordService.todaysPuzzle?.date != ContentReleaseCalendar().dailyDateString)
                }
                .confirmationDialog(
                    "Reset Today's Midword?",
                    isPresented: $showResetMidwordConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        midwordService.debugResetTodaysProgress()
                        onDailyGameReset?(ContentReleaseCalendar().dailyDateString)
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("Your guesses for today's Midword will be cleared and the game will restart.")
                }

                // MARK: - Onboarding

                Section("Onboarding") {
                    Button(role: .destructive) {
                        showOnboardingResetConfirmation = true
                    } label: {
                        Label("Reset first-time onboarding", systemImage: "trash")
                    }

                    Button {
                        settings.resetBackwordRulesNotice()
                        dismiss()
                    } label: {
                        Label("Replay Backword rules update", systemImage: "arrow.counterclockwise")
                    }
                }
                .confirmationDialog(
                    "Reset first-time onboarding?",
                    isPresented: $showOnboardingResetConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Reset", role: .destructive) {
                        try? Tips.resetDatastore()
                        try? Tips.configure([
                            .datastoreLocation(.applicationDefault),
                            .displayFrequency(.immediate)
                        ])
                        settings.resetBackwordOnboarding()
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("Onboarding tooltips and the first-time Backword introduction will be reset.")
                }

                // MARK: - Cache

                Section("Cache") {
                    Button(role: .destructive) {
                        showPurgeDailyConfirmation = true
                    } label: {
                        Label("Purge Quick Crossword", systemImage: "trash")
                    }
                    Button(role: .destructive) {
                        showPurgeWeeklyConfirmation = true
                    } label: {
                        Label("Purge Weekly Crossword", systemImage: "trash")
                    }
                    Button(role: .destructive) {
                        showPurgeBackwordConfirmation = true
                    } label: {
                        Label("Purge Backword", systemImage: "trash")
                    }
                    Button(role: .destructive) {
                        Task { await anagramService.purgeCache() }
                        dismiss()
                    } label: {
                        Label("Purge Anagram", systemImage: "trash")
                    }
                    Button(role: .destructive) {
                        showPurgeWOTDConfirmation = true
                    } label: {
                        Label("Purge Word of the Day", systemImage: "trash")
                    }
                }
                .confirmationDialog(
                    "Purge Quick Crossword?",
                    isPresented: $showPurgeDailyConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Purge", role: .destructive) {
                        Task {
                            await homeViewModel?.debugPurgeDailyPuzzle()
                        }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("The cached Quick Crossword will be deleted. The app will fetch a fresh copy from Supabase.")
                }
                .confirmationDialog(
                    "Purge Weekly Crossword?",
                    isPresented: $showPurgeWeeklyConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Purge", role: .destructive) {
                        Task {
                            await homeViewModel?.debugPurgeWeeklyPuzzle()
                        }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("The cached weekly crossword will be deleted. The app will fetch a fresh copy from Supabase.")
                }
                .confirmationDialog(
                    "Purge Backword?",
                    isPresented: $showPurgeBackwordConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Purge", role: .destructive) {
                        Task { await backwordService.purgeCache() }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("The cached Backword will be deleted. The app will fetch a fresh copy from Supabase.")
                }
                .confirmationDialog(
                    "Purge Word of the Day?",
                    isPresented: $showPurgeWOTDConfirmation,
                    titleVisibility: .visible
                ) {
                    Button("Purge", role: .destructive) {
                        Task { await wotdService.purgeCache() }
                        dismiss()
                    }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("The cached Word of the Day will be deleted. The app will fetch a fresh copy from Supabase.")
                }
            }
            .navigationTitle("Debug Settings")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showSignInErrorPreview) {
                AccountSheet(initialDestination: .signIn, previewsSignIn: true)
                    .environmentObject(accountService)
            }
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }

    private var debugOverrideDescription: String {
        guard let value = storeService.debugProOverrideValue else {
            return "StoreKit"
        }

        return value ? "Forcing Pro" : "Forcing Free"
    }

    private var foregroundWindowScene: UIWindowScene? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
    }

    private func presentSignInErrorPreview(_ preview: AccountSignInErrorPreview) {
        accountService.setDebugSignInErrorPreview(preview)
        showSignInErrorPreview = true
    }
}

#Preview {
    DebugSettingsView()
        .environmentObject(StoreService())
        .environmentObject(BackwordService())
        .environmentObject(AnagramService())
        .environmentObject(MidwordService())
        .environmentObject(WOTDService())
        .environmentObject(AdService())
        .environmentObject(AccountService())
}
#endif
