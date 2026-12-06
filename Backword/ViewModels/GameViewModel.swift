import SwiftUI
import Combine

@MainActor
final class GameViewModel: ObservableObject {

    // MARK: - Published State

    @Published var puzzle: Puzzle
    @Published var progress: UserProgress
    @Published var selectedRow: Int = 0
    @Published var selectedCol: Int = 0
    @Published var activeDirection: Direction = .across
    @Published var activeClue: Clue?
    @Published var isZenMode: Bool = false
    @Published var showHint: Bool = false
    @Published var showClueList: Bool = false
    @Published var isComplete: Bool = false
    @Published var showAlreadyAnswered: Bool = false
    @Published var adBonusHints: Int = 0

    let launchContext: PuzzleLaunchContext
    private let haptics = HapticsEngine()
    private var zenTimer: Timer?
    private let settings = AppSettings.shared
    private let persistProgress: (UserProgress) -> Void
    private var hasEditedProgress = false
    private var playClock = ActivePlayClock()
    private let timingAccountID = ProgressStorageNamespace.accountID

    // MARK: - Init

    init(
        puzzle: Puzzle,
        launchContext: PuzzleLaunchContext = .home,
        persistProgress: @escaping (UserProgress) -> Void = { $0.save() }
    ) {
        self.puzzle = puzzle
        self.launchContext = launchContext
        self.persistProgress = persistProgress
        let saved = UserProgress.load(puzzleId: puzzle.id)
        var loaded = saved ?? UserProgress(
            puzzleId: puzzle.id,
            size: puzzle.size,
            puzzleDate: puzzle.date,
            totalClues: puzzle.clues.count,
            isWeekly: puzzle.size > 12
        )
        if saved == nil { loaded.activePlayMilliseconds = 0 }
        // Back-fill metadata for legacy progress files
        if loaded.puzzleDate == nil {
            loaded.puzzleDate = puzzle.date
            loaded.totalClues = puzzle.clues.count
            loaded.isWeekly = puzzle.size > 12
            persistProgress(loaded)
        }
        self.progress = loaded
        // Use the same presentation trigger for a restored terminal game as
        // for a game that completes during this session.
        self.isComplete = loaded.isComplete

        // Select the first white cell
        if let first = firstWhiteCell() {
            selectedRow = first.row
            selectedCol = first.col
        }
        updateActiveClue()
    }

    func setActivePlayRunning(_ running: Bool) {
        if running, !progress.isComplete, progress.activePlayMilliseconds != nil {
            playClock.resume()
        } else {
            let elapsed = playClock.checkpoint(pausing: true)
            guard elapsed > 0, !progress.isComplete, let accumulated = progress.activePlayMilliseconds,
                  ProgressStorageNamespace.accountID == timingAccountID else { return }
            progress.activePlayMilliseconds = accumulated + elapsed
            persistProgress(progress)
        }
    }

    private func checkpointActivePlay() {
        guard let accumulated = progress.activePlayMilliseconds else { return }
        progress.activePlayMilliseconds = accumulated + playClock.checkpoint()
    }

    var isDailyCrossword: Bool {
        puzzle.size <= 12
    }

    var canRestoreCloudProgress: Bool { !hasEditedProgress }

    @discardableResult
    func restoreCloudProgress(_ saved: UserProgress?) -> Bool {
        guard canRestoreCloudProgress, let saved, saved.puzzleId == puzzle.id, saved != progress,
              saved.entries.count == puzzle.size,
              saved.entries.allSatisfy({ $0.count == puzzle.size }) else { return false }
        let completionChanged = progress.isComplete != saved.isComplete
        progress = saved
        if completionChanged { isComplete = saved.isComplete }
        if !activeClueIsHinted { showHint = false }
        return true
    }

    var shouldShowDailyCrosswordOnboarding: Bool {
        launchContext == .home && isDailyCrossword && !settings.hasSeenDailyCrosswordOnboarding
    }

    func markDailyCrosswordOnboardingSeen() {
        settings.hasSeenDailyCrosswordOnboarding = true
    }

    // MARK: - Cell State

    func enteredLetter(row: Int, col: Int) -> Character? {
        guard let str = progress.entries[row][col], let ch = str.first else { return nil }
        return ch
    }

    func isSelected(row: Int, col: Int) -> Bool {
        row == selectedRow && col == selectedCol
    }

    func isInActiveWord(row: Int, col: Int) -> Bool {
        guard let clue = activeClue else { return false }
        return clue.cells.contains { $0.row == row && $0.col == col }
    }

    func isCompleted(row: Int, col: Int) -> Bool {
        guard let cell = cellData(row: row, col: col) else { return false }
        var done = false
        if let acrossId = cell.acrossClueId {
            done = done || progress.completedClueIds.contains(acrossId)
        }
        if let downId = cell.downClueId {
            done = done || progress.completedClueIds.contains(downId)
        }
        return done
    }

    func cellData(row: Int, col: Int) -> CellData? {
        guard row >= 0, row < puzzle.size, col >= 0, col < puzzle.size else { return nil }
        return puzzle.cells[row][col]
    }

    // MARK: - Selection

    func selectCell(row: Int, col: Int) {
        guard let cell = cellData(row: row, col: col), !cell.isBlack else { return }

        if row == selectedRow && col == selectedCol {
            // Tap same cell — toggle direction
            toggleDirection()
        } else {
            selectedRow = row
            selectedCol = col

            let clues = puzzle.cluesAt(row: row, col: col)

            // 1. Determine if this cell is the START of the across/down words
            let isNumberedCell = (cell.clueNumber != nil)
            let startsAcross = isNumberedCell && (clues.across?.number == cell.clueNumber)
            let startsDown = isNumberedCell && (clues.down?.number == cell.clueNumber)

            // 2. Pick direction based on whether it's a numbered starting cell
            if startsAcross && !startsDown {
                // It's the start of an Across word only (e.g., taps 12-Across)
                activeDirection = .across
            } else if startsDown && !startsAcross {
                // It's the start of a Down word only (e.g., taps 9-Down)
                activeDirection = .down
            } else if startsAcross && startsDown {
                // It starts BOTH an Across and Down word.
                // Keep the current activeDirection, user can tap again to toggle.
            } else {
                // 3. Fallback for non-numbered cells (middle of a word)
                if clues.across != nil && clues.down == nil {
                    activeDirection = .across
                } else if clues.across == nil && clues.down != nil {
                    activeDirection = .down
                }
                // else it intersects both, so keep current direction
            }
        }

        updateActiveClue()
        haptics.play(.clueNavigated)
    }

    func toggleDirection() {
        let clues = puzzle.cluesAt(row: selectedRow, col: selectedCol)
        switch activeDirection {
        case .across:
            if clues.down != nil { activeDirection = .down }
        case .down:
            if clues.across != nil { activeDirection = .across }
        }
        updateActiveClue()
    }

    // MARK: - Clue Navigation

    func navigateToClue(_ clue: Clue) {
        activeDirection = clue.direction
        selectedRow = clue.startRow
        selectedCol = clue.startCol

        // Move to first empty cell in the word if possible
        for cell in clue.cells {
            if progress.entries[cell.row][cell.col] == nil {
                selectedRow = cell.row
                selectedCol = cell.col
                break
            }
        }

        if activeClue?.id != clue.id { showHint = false }
        activeClue = clue
        haptics.play(.clueNavigated)
    }

    func nextClue() {
        guard let current = activeClue else { return }
        let clues = activeDirection == .across ? puzzle.acrossClues : puzzle.downClues
        if let idx = clues.firstIndex(where: { $0.id == current.id }) {
            let next = clues[(idx + 1) % clues.count]
            navigateToClue(next)
        }
    }

    func previousClue() {
        guard let current = activeClue else { return }
        let clues = activeDirection == .across ? puzzle.acrossClues : puzzle.downClues
        if let idx = clues.firstIndex(where: { $0.id == current.id }) {
            let prev = clues[(idx - 1 + clues.count) % clues.count]
            navigateToClue(prev)
        }
    }

    // MARK: - Input

    func enterLetter(_ letter: Character) {
        guard progress.gaveUpAt == nil else { return }
        guard !puzzle.cells[selectedRow][selectedCol].isBlack else { return }
        let entered = String(letter).uppercased()

        if AppSettings.shared.crosswordCorrectHighlight && isCompleted(row: selectedRow, col: selectedCol) {
            guard progress.entries[selectedRow][selectedCol] == entered else { return }
            haptics.play(.letterEntered)
            advanceToNextCell()
            saveProgress()
            return
        }

        let wasUnstarted = !progress.entries.flatMap { $0 }.contains { $0 != nil }
        progress.entries[selectedRow][selectedCol] = entered
        if wasUnstarted {
            BackwordAnalyticsService.shared.log(.gameStarted(game: analyticsGame))
        }
        haptics.play(.letterEntered)

        checkWordCompletion()
        advanceToNextCell()
        saveProgress()
    }

    func deleteLetter() {
        guard progress.gaveUpAt == nil else { return }
        let lockEnabled = AppSettings.shared.crosswordCorrectHighlight

        if lockEnabled && isCompleted(row: selectedRow, col: selectedCol) {
            moveToPreviousCell()
            return
        }

        if progress.entries[selectedRow][selectedCol] != nil {
            progress.entries[selectedRow][selectedCol] = nil
        } else {
            moveToPreviousCell()
            if !(lockEnabled && isCompleted(row: selectedRow, col: selectedCol)) {
                progress.entries[selectedRow][selectedCol] = nil
            }
        }
        saveProgress()
    }

    // MARK: - Give Up

    var hasGivenUp: Bool {
        progress.gaveUpAt != nil
    }

    var currentScore: Int {
        let total = puzzle.clues.count
        guard total > 0 else { return 0 }
        let percentComplete = Int(Double(progress.completedClueIds.count) / Double(total) * 100)
        return max(0, Int.crosswordScore(percentComplete: percentComplete) - progress.hintsUsed / 3)
    }

    func canGiveUp(isProUser: Bool, todayString: String = DateFormatting().todayString()) -> Bool {
        launchContext.canGiveUp(
            puzzle: puzzle,
            progress: progress,
            isProUser: isProUser,
            todayString: todayString
        )
    }

    func giveUp(displayScore: Int) {
        guard progress.gaveUpAt == nil else { return }

        var revealedCells = Set<String>()
        for row in 0..<puzzle.size {
            for col in 0..<puzzle.size {
                guard let letter = puzzle.cells[row][col].letter else { continue }
                if !isCompleted(row: row, col: col) {
                    revealedCells.insert(Self.cellKey(row: row, col: col))
                }
                progress.entries[row][col] = letter.uppercased()
            }
        }

        progress.completedClueIds = Set(puzzle.clues.map(\.id))
        checkpointActivePlay()
        let gaveUpAt = Date()
        progress.completedAt = gaveUpAt
        progress.gaveUpAt = gaveUpAt
        progress.gaveUpScore = displayScore
        progress.gaveUpRevealedCells = revealedCells
        logGameCompletion(outcome: .gaveUp, score: displayScore)
        haptics.play(.puzzleCompleted)
        saveProgress()
        isComplete = true
    }

    func isGaveUpRevealed(row: Int, col: Int) -> Bool {
        progress.gaveUpRevealedCells.contains(Self.cellKey(row: row, col: col))
    }

    // MARK: - Hints

    static func canUseHintWithoutRewardedBanner(
        isProUser: Bool,
        activeClueIsHinted: Bool,
        hintedClueCount: Int,
        freeHintLimit: Int,
        adBonusHints: Int,
        rewardedAdsEnabled: Bool = AdConfiguration.adsEnabled
    ) -> Bool {
        !rewardedAdsEnabled || isProUser || activeClueIsHinted || hintedClueCount < freeHintLimit + adBonusHints
    }

    var needsHintConfirmation: Bool {
        activeClue != nil && !progress.isComplete && !activeClueIsHinted && !activeClueIsAlreadyAnswered
    }

    static func hintConfirmationMessage(hintsUsed: Int) -> String {
        switch hintsUsed % 3 {
        case 0: return "This hint and the next one are free. The third costs 1 point."
        case 1: return "This hint is free. The next one costs 1 point."
        default: return "This hint costs 1 point."
        }
    }

    func useHint() {
        guard progress.gaveUpAt == nil else { return }
        guard let clue = activeClue else { return }

        // Don't consume a hint if the clue is already fully answered
        if activeClueIsAlreadyAnswered {
            showAlreadyAnswered = true
            Task {
                try? await Task.sleep(nanoseconds: 3_000_000_000)
                showAlreadyAnswered = false
            }
            return
        }

        if showHint {
            // Toggle back to original clue — free, already paid
            showHint = false
        } else if progress.hintedClueIds.contains(clue.id) {
            // Already paid for this hint in a previous tap — show it free
            showHint = true
        } else {
            // First time hinting this clue — charge one hint
            showHint = true
            progress.hintedClueIds.insert(clue.id)
            progress.hintsUsed += 1
            haptics.play(.hintUsed)
            saveProgress()
        }
    }

    @discardableResult
    func grantRewardedHint() -> Bool {
        guard activeClue != nil else { return false }

        guard !activeClueIsAlreadyAnswered else {
            useHint()
            return false
        }

        if activeClueIsHinted {
            showHint = true
            return true
        }

        adBonusHints += 1
        useHint()
        return true
    }

    var currentClueText: String {
        guard let clue = activeClue else { return "" }
        return showHint ? clue.hint : clue.text
    }

    var activeClueIsHinted: Bool {
        guard let clue = activeClue else { return false }
        return progress.hintedClueIds.contains(clue.id)
    }

    private var activeClueIsAlreadyAnswered: Bool {
        guard let clue = activeClue else { return false }
        return clue.cells.allSatisfy { progress.entries[$0.row][$0.col] != nil }
    }

    // MARK: - Zen Mode

    private func activateZenMode() {
        zenTimer?.invalidate()
        withAnimation(.easeInOut(duration: 0.4)) {
            isZenMode = true
        }
        zenTimer = Timer.scheduledTimer(withTimeInterval: 3.0, repeats: false) { [weak self] _ in
            Task { @MainActor in
                withAnimation(.easeInOut(duration: 0.6)) {
                    self?.isZenMode = false
                }
            }
        }
    }

    func deactivateZenMode() {
        zenTimer?.invalidate()
        withAnimation(.easeInOut(duration: 0.4)) {
            isZenMode = false
        }
    }

    // MARK: - Completion Detection

    private func checkWordCompletion() {
        guard let clue = activeClue else { return }
        checkClueCompletion(clue)

        // Also check the crossing clue
        let crossClues = puzzle.cluesAt(row: selectedRow, col: selectedCol)
        if activeDirection == .across, let downClue = crossClues.down {
            checkClueCompletion(downClue)
        } else if activeDirection == .down, let acrossClue = crossClues.across {
            checkClueCompletion(acrossClue)
        }
    }

    private func checkClueCompletion(_ clue: Clue) {
        guard !progress.completedClueIds.contains(clue.id) else { return }

        let enteredWord = clue.cells.compactMap { progress.entries[$0.row][$0.col] }.joined()
        if enteredWord.uppercased() == clue.answer.uppercased() {
            progress.completedClueIds.insert(clue.id)
            haptics.play(.wordCompleted)

            // Check full puzzle completion
            if progress.completedClueIds.count == puzzle.clues.count {
                checkpointActivePlay()
                progress.completedAt = Date()
                isComplete = true
                haptics.play(.puzzleCompleted)
                recordRating()
                logGameCompletion(outcome: .solved, score: currentScore)
            }
        }
    }

    private var analyticsGame: BackwordAnalyticsEvent.Game {
        puzzle.size > 12 ? .weeklyCrossword : .dailyCrossword
    }

    private func logGameCompletion(outcome: BackwordAnalyticsEvent.GameOutcome, score: Int) {
        let releaseCalendar = ContentReleaseCalendar(now: progress.completedAt ?? Date())
        let completedOnReleaseDate = puzzle.size > 12
            ? releaseCalendar.weeklyDateString == puzzle.date
            : releaseCalendar.dailyDateString == puzzle.date
        BackwordAnalyticsService.shared.log(
            .gameCompleted(
                game: analyticsGame,
                outcome: outcome,
                releaseDay: completedOnReleaseDate,
                score: completedOnReleaseDate ? score : 0,
                durationSeconds: progress.elapsedTime
            )
        )
    }

    private func recordRating() {
        let ratingService = OverallRatingService()
        // Determine if this is a weekly puzzle (size > 12) vs daily
        if puzzle.size > 12 {
            ratingService.recordWeeklyCrossword(
                completedClues: progress.completedClueIds.count,
                totalClues: puzzle.clues.count,
                date: puzzle.date,
                hintsUsed: progress.hintsUsed
            )
        } else {
            ratingService.recordDailyCrossword(
                completedClues: progress.completedClueIds.count,
                totalClues: puzzle.clues.count,
                date: puzzle.date,
                hintsUsed: progress.hintsUsed
            )
        }
    }

    // MARK: - Navigation Helpers

    private func advanceToNextCell() {
        guard let clue = activeClue else { return }
        let cells = clue.cells
        guard let currentIdx = cells.firstIndex(where: { $0.row == selectedRow && $0.col == selectedCol }) else { return }

        // Try to find the next empty cell in this word
        for i in (currentIdx + 1)..<cells.count {
            if progress.entries[cells[i].row][cells[i].col] == nil {
                selectedRow = cells[i].row
                selectedCol = cells[i].col
                return
            }
        }

        // All remaining cells filled — just move to the next cell if possible
        let nextIdx = currentIdx + 1
        if nextIdx < cells.count {
            selectedRow = cells[nextIdx].row
            selectedCol = cells[nextIdx].col
        }
    }

    private func moveToPreviousCell() {
        guard let clue = activeClue else { return }
        let cells = clue.cells
        guard let currentIdx = cells.firstIndex(where: { $0.row == selectedRow && $0.col == selectedCol }) else { return }

        if currentIdx > 0 {
            selectedRow = cells[currentIdx - 1].row
            selectedCol = cells[currentIdx - 1].col
        }
    }

    private func updateActiveClue() {
        let clues = puzzle.cluesAt(row: selectedRow, col: selectedCol)
        switch activeDirection {
        case .across: activeClue = clues.across ?? clues.down
        case .down:   activeClue = clues.down ?? clues.across
        }
        showHint = false
    }

    private func firstWhiteCell() -> (row: Int, col: Int)? {
        for row in 0..<puzzle.size {
            for col in 0..<puzzle.size {
                if !puzzle.cells[row][col].isBlack { return (row, col) }
            }
        }
        return nil
    }

    private func saveProgress() {
        if !progress.isComplete { checkpointActivePlay() }
        hasEditedProgress = true
        captureReleaseDateScoreIfEligible()
        persistProgress(progress)
    }

    /// Freeze the score earned during the puzzle's own release window. Once
    /// the date has passed, archive play can save the grid but cannot improve
    /// this value; it is the cross-device source of truth for Overall Rating.
    private func captureReleaseDateScoreIfEligible(
        releaseCalendar: ContentReleaseCalendar = ContentReleaseCalendar()
    ) {
        guard progress.gaveUpAt == nil else { return }
        let isReleaseDate = puzzle.size > 12
            ? puzzle.date == releaseCalendar.weeklyDateString
            : puzzle.date == releaseCalendar.dailyDateString
        guard isReleaseDate else { return }
        progress.releaseDateScore = currentScore
    }

    private static func cellKey(row: Int, col: Int) -> String {
        "\(row),\(col)"
    }
}
