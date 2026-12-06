import Foundation
import Testing
@testable import Backword

@Suite("Active play timing")
struct ActivePlayTimingTests {
    @Test("Pausing and resuming excludes the gap and retains subsecond time")
    func pausesAndResumes() {
        var clock = ActivePlayClock()
        clock.resume(at: 100)
        clock.resume(at: 300)
        let first = clock.checkpoint(at: 10_535, pausing: true)
        #expect(first == 10_435)
        #expect(clock.elapsed(sinceCheckpointAt: 200_000) == 0)

        clock.resume(at: 200_000)
        let second = clock.checkpoint(at: 219_600)
        #expect(first + second == 30_035)
        #expect(clock.elapsed(sinceCheckpointAt: 219_900) == 300)
    }

    @Test("Crossword stats combine saved active durations and legacy times")
    func crosswordHistory() throws {
        let end = Date(timeIntervalSince1970: 1794484800)
        let date = ContentReleaseCalendar(now: end).dailyDateString
        var legacy = UserProgress(puzzleId: "legacy", size: 9, puzzleDate: date, isWeekly: false)
        legacy.startedAt = end.addingTimeInterval(-3_600)
        legacy.completedAt = end
        var tracked = legacy
        tracked.activePlayMilliseconds = 600_500

        let restored = try JSONDecoder().decode(UserProgress.self, from: JSONEncoder().encode(tracked))
        #expect(CrosswordSolveTimeSummary.solveTime(from: legacy, isWeekly: false) == 3_600)
        #expect(CrosswordSolveTimeSummary.solveTime(from: restored, isWeekly: false) == 600)
        #expect(CrosswordSolveTimeSummary.formattedAverageTime(from: [legacy, restored], isWeekly: false) == 2_100.formattedTimeHHMMSS)
    }

    @Test("Midword scores resumed play with hint penalties and retains its completion duration through sync")
    @MainActor func midwordCompletion() {
        let now = Date(timeIntervalSince1970: 1794484800)
        let puzzle = MidwordPuzzle(id: "active", date: ContentReleaseCalendar(now: now).dailyDateString,
            puzzleNumber: 1, firstWord: "BANK", secondWord: "BOOK", answer: "NOTE", alternatives: [])
        let fresh = MidwordViewModel(puzzle: puzzle, persistsChanges: false, logEvent: { _ in })
        fresh.start(now: now)
        #expect(fresh.progress.activePlayMilliseconds == 0)

        var saved = fresh.progress
        saved.activePlayMilliseconds = 12_500
        let model = MidwordViewModel(puzzle: puzzle, progress: saved, persistsChanges: false, logEvent: { _ in })
        model.revealHint(now: now.addingTimeInterval(3_500))
        for letter in "OTE" { model.enterLetter(letter) }
        model.submitGuess(now: now.addingTimeInterval(3_600))
        #expect(model.progress.elapsedSecondsAtCompletion == 12)
        #expect(model.progress.releaseDateScore == 4)

        var other = saved
        other.startedAt = now.addingTimeInterval(-100)
        other.activePlayMilliseconds = 18_000
        #expect(MidwordProgress.merged(saved, other).activePlayMilliseconds == 18_000)
        let completion = MidwordProgress.merged(model.progress, other)
        #expect(completion.elapsedSecondsAtCompletion == 12)
        #expect(completion.releaseDateScore == 4)
    }

    @Test("Anagram save retains completed active time")
    func anagramSaveRoundTrip() throws {
        let now = Date(timeIntervalSince1970: 1794484800)
        let puzzle = AnagramPuzzle(
            id: "active", date: ContentReleaseCalendar(now: now).dailyDateString, puzzleNumber: 1,
            schemaVersion: 1, answer: "TRIANGLE", acceptedAnswers: [], initialScramble: "RAGTLINE"
        )
        var saved = AnagramProgress(puzzle: puzzle, now: now)
        saved.activePlayMilliseconds = 29_900
        var solved = saved
        for letter in puzzle.answer {
            let tile = try #require(solved.availableTileIDs.first { Array(puzzle.initialScramble)[$0] == letter })
            solved.place(tile, in: puzzle, now: now.addingTimeInterval(3_600))
        }
        let restored = try JSONDecoder().decode(AnagramProgress.self, from: JSONEncoder().encode(solved))
        #expect(restored.activePlayMilliseconds == 29_900)
        #expect(AnagramProgress.merged(saved, restored).elapsedSecondsAtCompletion == 29)
        #expect(restored.releaseDateScore == 5)
    }
}
