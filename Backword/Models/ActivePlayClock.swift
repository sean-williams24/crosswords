import Foundation

/// The running interval is process-local. Only the accumulated duration is saved.
struct ActivePlayClock {
    private var anchor: Int?

    private static var milliseconds: Int {
        Int(ProcessInfo.processInfo.systemUptime * 1_000)
    }

    mutating func resume(at milliseconds: Int? = nil) {
        if anchor == nil { anchor = milliseconds ?? Self.milliseconds }
    }

    func elapsed(sinceCheckpointAt milliseconds: Int? = nil) -> Int {
        anchor.map { max(0, (milliseconds ?? Self.milliseconds) - $0) } ?? 0
    }

    mutating func checkpoint(at milliseconds: Int? = nil, pausing: Bool = false) -> Int {
        let now = milliseconds ?? Self.milliseconds
        let elapsed = elapsed(sinceCheckpointAt: now)
        if pausing {
            anchor = nil
        } else if anchor != nil {
            anchor = now
        }
        return elapsed
    }
}
