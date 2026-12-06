import Foundation

@MainActor
final class MidwordViewModel: ObservableObject {
    let puzzle: MidwordPuzzle
    @Published private(set) var progress: MidwordProgress
    @Published private(set) var input = ""
    @Published private(set) var message: String?
    private var messageDismissalTask: Task<Void, Never>?
    private let haptics: HapticsPlaying
    private let persistsChanges: Bool
    private let logEvent: (BackwordAnalyticsEvent) -> Void
    private var hasEditedProgress = false
    private var playClock = ActivePlayClock()
    private let timingAccountID = ProgressStorageNamespace.accountID

    init(
        puzzle: MidwordPuzzle,
        progress: MidwordProgress? = nil,
        haptics: HapticsPlaying = HapticsEngine(),
        persistsChanges: Bool = true,
        logEvent: @escaping (BackwordAnalyticsEvent) -> Void = { BackwordAnalyticsService.shared.log($0) }
    ) {
        self.puzzle = puzzle
        self.progress = progress ?? (persistsChanges ? MidwordProgress.load(date: puzzle.date) : nil)
            ?? MidwordProgress(date: puzzle.date)
        self.haptics = haptics
        self.persistsChanges = persistsChanges
        self.logEvent = logEvent
    }

    /// Stable saved indices let existing rows move down when a newer guess arrives.
    var previousGuessIndices: [Int] {
        progress.guesses.indices.reversed().filter { !puzzle.accepts(progress.guesses[$0]) }
    }

    var hasStarted: Bool { progress.startedAt != nil }
    var showsGameplay: Bool { hasStarted || isComplete }

    var canRestoreCloudProgress: Bool { persistsChanges && !hasEditedProgress && input.isEmpty }

    @discardableResult
    func restoreCloudProgress(_ saved: MidwordProgress?) -> Bool {
        guard canRestoreCloudProgress, let saved, saved.date == puzzle.date, saved != progress else { return false }
        progress = saved
        return true
    }

    func setActivePlayRunning(_ running: Bool) {
        if running, !isComplete, progress.activePlayMilliseconds != nil {
            playClock.resume()
        } else {
            let elapsed = playClock.checkpoint(pausing: true)
            guard elapsed > 0, !isComplete, let accumulated = progress.activePlayMilliseconds,
                  ProgressStorageNamespace.accountID == timingAccountID else { return }
            progress.activePlayMilliseconds = accumulated + elapsed
            progress.updatedAt = Date()
            persist(markEdited: false)
        }
    }

    func elapsedSeconds(at date: Date) -> Int {
        progress.elapsedSeconds(at: date, runningMilliseconds: playClock.elapsed())
    }

    private func checkpointActivePlay() {
        guard let accumulated = progress.activePlayMilliseconds else { return }
        progress.activePlayMilliseconds = accumulated + playClock.checkpoint()
    }

    func start(now: Date = Date(), tracksActivePlay: Bool = true) {
        guard !hasStarted, !isComplete else { return }
        progress.start(at: now)
        if tracksActivePlay { progress.activePlayMilliseconds = 0 }
        persist()
        logEvent(.gameStarted(game: .midword))
    }
    var isComplete: Bool { progress.isComplete }
    func completionShareResult(rating: OverallRating, isPro: Bool, progressRecords: [MidwordProgress]? = nil) -> PuzzleShareResult? {
        guard isComplete else { return nil }
        let records = (progressRecords ?? MidwordProgress.loadAll()).filter { $0.date != puzzle.date } + [progress]
        return .midword(
            puzzle: puzzle, progress: progress,
            history: MidwordStatsHistory.make(rating: rating, progressRecords: records),
            rating: rating, isPro: isPro
        )
    }
    var gameExplainer: String {
        if progress.isWon {
            let count = progress.guesses.count
            return "Solved in \(count) \(count == 1 ? "guess" : "guesses")..."
        }
        if progress.isFailed && !progress.isGaveUp { return "Not this time, the answer was..." }
        return progress.isGaveUp ? "You gave up,\nthe answer was..." : "Find the link that ends the top word and starts the bottom word to make 2 new words"
    }
    var canHint: Bool { progress.canHint(for: puzzle) }
    var hintPenaltyText: String? {
        let seconds = progress.penaltySeconds
        return seconds > 0 ? "+\(seconds) sec hint penalty" : nil
    }
    var revealedPrefix: String { String(puzzle.answer.prefix(progress.revealedLetterCount)) }
    var currentGuess: String { revealedPrefix + input }
    var canSubmit: Bool { hasStarted && !isComplete && currentGuess.count == puzzle.answer.count }

    func revealHint(now: Date = Date()) {
        guard canHint else { return }
        checkpointActivePlay()
        progress.revealHint(for: puzzle, at: now)
        input = ""
        clearMessage()
        haptics.play(.hintUsed)
        persist()
    }

    func enterLetter(_ letter: Character) {
        let upper = String(letter).uppercased()
        guard hasStarted, !isComplete, currentGuess.count < puzzle.answer.count,
              upper.utf8.count == 1,
              let byte = upper.utf8.first, (65...90).contains(byte) else { return }
        input.append(contentsOf: upper)
        clearMessage()
        haptics.play(.letterEntered)
    }

    func deleteLetter() {
        guard !isComplete, !input.isEmpty else { return }
        input.removeLast()
        clearMessage()
        haptics.play(.letterEntered)
    }

    func giveUp(now: Date = Date()) {
        guard hasStarted, !isComplete else { return }
        checkpointActivePlay()
        progress.giveUp(at: now)
        input = ""
        clearMessage()
        haptics.play(.backwordGameLost)
        persist()
        logCompletion()
    }

    func submitGuess(now: Date = Date(), isValidWord: (String) -> Bool = WordValidator.isValidEnglishWord) {
        guard canSubmit else { return }
        let guess = currentGuess
        guard !progress.guesses.contains(guess) else {
            showValidationMessage("Already guessed")
            return
        }
        let isApprovedAnswer = puzzle.accepts(guess)
        let hasMultipleDistinctLetters = Set(guess).count > 1
        guard isApprovedAnswer || (hasMultipleDistinctLetters && isValidWord(guess)) else {
            showValidationMessage("Not in the dictionary")
            return
        }
        checkpointActivePlay()
        progress.submit(guess, for: puzzle, at: now)
        if progress.isWon {
            haptics.play(.backwordGameWon)
        } else if progress.isFailed {
            haptics.play(.backwordGameLost)
        } else {
            haptics.play(.backwordGuessIncorrect)
        }
        input = ""
        clearMessage()
        persist()
        if isComplete { logCompletion() }
    }

    func clearMessage() {
        messageDismissalTask?.cancel()
        messageDismissalTask = nil
        message = nil
    }

    private func showValidationMessage(_ text: String) {
        clearMessage()
        message = text
        messageDismissalTask = Task { [weak self] in
            do {
                try await Task.sleep(nanoseconds: 3_000_000_000)
            } catch {
                return
            }
            guard !Task.isCancelled else { return }
            self?.message = nil
            self?.messageDismissalTask = nil
        }
    }

    private func persist(markEdited: Bool = true) {
        if markEdited { hasEditedProgress = true }
        if persistsChanges { progress.save() }
    }

    private func logCompletion() {
        guard let completedAt = progress.completedAt else { return }
        logEvent(.gameCompleted(
            game: .midword,
            outcome: progress.isWon ? .won : .failed,
            releaseDay: ContentReleaseCalendar(now: completedAt).dailyDateString == puzzle.date,
            score: progress.releaseDateScore,
            durationSeconds: progress.elapsedSecondsAtCompletion.map { TimeInterval($0) }
        ))
    }
}
