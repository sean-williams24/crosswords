//  PuzzleStatus.swift

import SwiftUI

enum PuzzleStatus {
    case completedOnTime
    case completedLate
    case wonBackwordOnTime(Int)
    case wonBackword(Int)
    case failedBackword
    case gaveUp
    case inProgress
    case notStarted

    var isGaveUp: Bool {
        if case .gaveUp = self { return true }
        return false
    }

    var icon: String {
        switch self {
        case .completedOnTime: return "checkmark.circle.fill"
        case .completedLate:   return "checkmark.circle.fill"
        case .wonBackwordOnTime:
            return "checkmark.circle.fill"
        case .wonBackword:     return "checkmark.circle.fill"
        case .failedBackword, .gaveUp: return "xmark.circle.fill"
        case .inProgress:      return "pencil.circle"
        case .notStarted:      return "circle"
        }
    }

    var usesWhiteCheckmark: Bool {
        switch self {
        case .completedOnTime, .completedLate, .wonBackwordOnTime, .wonBackword:
            true
        case .failedBackword, .gaveUp, .inProgress, .notStarted:
            false
        }
    }

    var label: String {
        switch self {
        case .completedOnTime:         return "Solved"
        case .completedLate:           return "Finished"
        case .wonBackwordOnTime(let count):
            return "\(count) guess\(count == 1 ? "" : "es")"
        case .wonBackword(let count):  return "\(count) guess\(count == 1 ? "" : "es")"
        case .failedBackword:          return "Failed"
        case .gaveUp:                  return "Gave up"
        case .inProgress:              return "In Progress"
        case .notStarted:              return "New"
        }
    }

    var color: Color {
        switch self {
        case .completedOnTime: return .solvedGold
        case .completedLate:   return .appCorrect
        case .wonBackwordOnTime:
            return .solvedGold
        case .wonBackword:     return .appCorrect
        case .failedBackword, .gaveUp: return .red.opacity(0.7)
        case .inProgress:      return .appAccent
        case .notStarted:      return .appTextPrimary
        }
    }

    var backgroundColor: Color {
        switch self {
        case .failedBackword, .gaveUp: return .red.opacity(0.08)
        case .notStarted:     return color.opacity(0.08)
        default:              return color.opacity(0.12)
        }
    }

    static func midwordStatus(for progress: MidwordProgress?) -> PuzzleStatus {
        guard let progress else { return .notStarted }
        guard let completedAt = progress.completedAt else {
            return progress.startedAt == nil && progress.guesses.isEmpty ? .notStarted : .inProgress
        }
        guard progress.isWon else { return progress.isGaveUp ? .gaveUp : .failedBackword }
        let completionDate = ContentReleaseCalendar(now: completedAt).dailyDateString
        return completionDate == progress.date ? .completedOnTime : .completedLate
    }

    static func decifrStatus(for entry: DecifrHistoryEntry) -> PuzzleStatus {
        if let score = entry.score {
            return score > 0 ? .completedOnTime : .failedBackword
        }
        return entry.guessCount == nil ? .notStarted : .inProgress
    }

    static func status(for entry: ArchiveEntry, isWeekly: Bool = false) -> PuzzleStatus {
        guard let progress = UserProgress.load(puzzleId: entry.id) else {
            return .notStarted
        }
        return crosswordStatus(for: progress, puzzleDate: entry.date, isWeekly: isWeekly)
    }

    static func crosswordStatus(for progress: UserProgress?, puzzleDate: String?, isWeekly: Bool) -> PuzzleStatus {
        guard let progress else { return .notStarted }
        if progress.gaveUpAt != nil { return .gaveUp }
        guard progress.isComplete, let completedAt = progress.completedAt else { return .inProgress }
        let releaseCalendar = ContentReleaseCalendar(now: completedAt)
        let completionDate = isWeekly ? releaseCalendar.weeklyDateString : releaseCalendar.dailyDateString
        return completionDate == puzzleDate ? .completedOnTime : .completedLate
    }

    static func status(for progress: BackwordProgress?) -> PuzzleStatus {
        guard let progress else { return .notStarted }
        if progress.isComplete {
            return progress.isWon ? .wonBackword(progress.guesses.count) : (progress.isGaveUp ? .gaveUp : .failedBackword)
        }
        return progress.guesses.isEmpty ? .notStarted : .inProgress
    }

    static func status(for progress: BackwordProgress?, puzzleDate: String) -> PuzzleStatus {
        guard let progress else { return .notStarted }
        guard progress.isComplete, let completedAt = progress.completedAt else {
            return progress.guesses.isEmpty ? .notStarted : .inProgress
        }
        guard progress.isWon else { return progress.isGaveUp ? .gaveUp : .failedBackword }

        let completionDate = ContentReleaseCalendar(now: completedAt).dailyDateString
        return completionDate == puzzleDate
            ? .wonBackwordOnTime(progress.guesses.count)
            : .wonBackword(progress.guesses.count)
    }

    static func status(for progress: AnagramProgress?) -> PuzzleStatus {
        guard let progress else { return .notStarted }
        switch progress.outcome {
        case .none:
            return .inProgress
        case .some(.gaveUp):
            return .gaveUp
        case .some(.solved):
            return progress.releaseDateScore > 0 ? .completedOnTime : .completedLate
        }
    }
}
