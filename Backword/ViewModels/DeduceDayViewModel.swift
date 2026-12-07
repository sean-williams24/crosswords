import Foundation
import Combine

@MainActor
final class DeduceDayViewModel: ObservableObject {
    enum Availability {
        case loading, ready, unavailable, offline
    }

    @Published private(set) var account: UUID?
    @Published private(set) var puzzle: DeduceDailyPuzzle?
    @Published private(set) var progress: DeduceProgress?
    @Published private(set) var game: SixfoldViewModel?
    @Published private(set) var availability: Availability = .loading
    @Published private(set) var history: [String: DeduceHistoryEntry] = [:]

    func homeStatus(for account: UUID?) -> String {
        guard self.account == account else { return "Loading puzzle…" }
        switch availability {
        case .loading: return "Loading puzzle…"
        case .unavailable: return "Puzzle unavailable"
        case .offline: return "Tap to retry"
        case .ready:
            if game?.outcome == .won { return "Solved" }
            if game?.outcome == .lost { return "Unsolved" }
            return progress == nil ? "New" : "In Progress"
        }
    }

    func refreshWhileActive(
        account: UUID?, service: DeduceService, isPlaying: Bool,
        onHistoryChanged: @escaping @MainActor () -> Void
    ) async {
        while !Task.isCancelled {
            let release = ContentReleaseCalendar()
            let date = release.dailyDateString
            let retry = await refresh(account: account, date: date, service: service, onHistoryChanged: onHistoryChanged)
            guard !Task.isCancelled, ContentReleaseCalendar().dailyDateString == date else { continue }
            guard let untilMidnight = ContentReleaseCalendar().secondsUntilDailyRefresh() else { return }
            let pending = account.map { service.hasPendingSaves(account: $0) } ?? false
            let retrySoon = retry || pending || (isPlaying && account != nil && puzzle != nil)
            do {
                try await Task.sleep(for: .seconds(retrySoon ? min(untilMidnight, 60) : untilMidnight))
            } catch { return }
        }
    }

    private func refresh(
        account: UUID?, date: String, service: DeduceService, onHistoryChanged: @escaping @MainActor () -> Void
    ) async -> Bool {
        history = service.cachedHistory(account: account)
        async let historyRefresh: Void = service.refreshHistory(account: account, today: date)
        let retryPuzzle = await refreshPuzzle(account: account, date: date, service: service, onHistoryChanged: onHistoryChanged)
        let retryHistory = (try? await historyRefresh) == nil
        if !Task.isCancelled {
            history = service.cachedHistory(account: account)
            onHistoryChanged()
        }
        return retryPuzzle || retryHistory
    }

    private func refreshPuzzle(
        account: UUID?, date: String, service: DeduceService, onHistoryChanged: @escaping @MainActor () -> Void
    ) async -> Bool {
        if self.account != account || puzzle?.date != date {
            if self.account != account { game = nil }
            self.account = account
            show(service.cachedPuzzle(date: date), account: account, service: service, onHistoryChanged: onHistoryChanged)
        } else {
            progress = service.cachedProgress(account: account, date: date)
        }
        availability = puzzle == nil ? .loading : .ready
        do {
            let puzzle = try await service.loadPuzzle(date: date)
            try Task.checkCancellation()
            show(puzzle, account: account, service: service, onHistoryChanged: onHistoryChanged)
            availability = puzzle == nil ? .unavailable : .ready
            guard let account else { return false }
            // Earlier offline saves can still sync on a day without a scheduled puzzle.
            await service.retryPreviousSaves(account: account, today: date)
            guard puzzle != nil, !Task.isCancelled else { return false }
            let resolved = try await service.syncProgress(account: account, date: date)
            try Task.checkCancellation()
            progress = resolved
            game?.restore(resolved)
            return false
        } catch {
            guard !Task.isCancelled else { return false }
            availability = puzzle == nil ? .offline : .ready
            return true
        }
    }

    private func show(
        _ puzzle: DeduceDailyPuzzle?, account: UUID?, service: DeduceService,
        onHistoryChanged: @escaping @MainActor () -> Void
    ) {
        let changed = puzzle != self.puzzle
        self.puzzle = puzzle
        guard let puzzle else {
            progress = nil
            game = nil
            return
        }
        let cached = service.cachedProgress(account: account, date: puzzle.date)
        progress = cached
        // A different account can have the same daily answer.
        if changed || game == nil {
            game = SixfoldViewModel(puzzle: puzzle, progress: cached) { [weak self] guesses in
                service.saveProgress(account: account, date: puzzle.date, guesses: guesses)
                let progress = service.cachedProgress(account: account, date: puzzle.date)
                self?.progress = progress
                self?.history = service.cachedHistory(account: account)
                let finished = progress?.score(for: puzzle) != nil
                if finished { onHistoryChanged() }
                if let account {
                    Task {
                        _ = try? await service.syncProgress(account: account, date: puzzle.date)
                        if self?.account == account { self?.history = service.cachedHistory(account: account) }
                        if finished { onHistoryChanged() }
                    }
                }
            }
        } else {
            game?.restore(cached)
        }
    }
}
