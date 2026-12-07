import SwiftUI

struct SixfoldWinningTile<Tile: View>: View {
    private enum Phase {
        case waiting, edge, glow, settled

        var angle: Angle {
            switch self {
            case .waiting, .settled: .zero
            case .edge: .degrees(-78)
            case .glow: .degrees(12)
            }
        }

        var showsFeedback: Bool { self == .glow || self == .settled }
    }

    let index: Int
    @ViewBuilder let tile: (Bool) -> Tile

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var phase = Phase.waiting

    var body: some View {
        let displayedPhase = reduceMotion ? .settled : phase
        let glows = displayedPhase == .glow
        tile(displayedPhase.showsFeedback)
            .rotation3DEffect(displayedPhase.angle, axis: (x: 0, y: 1, z: 0), perspective: 0.25)
            .scaleEffect(glows ? AppLayout.sixfoldWinningTileScale : 1)
            .offset(y: glows ? -AppLayout.sixfoldWinningTileLift : 0)
            .shadow(color: Color.sixfoldRightPlace.opacity(glows ? 0.7 : 0), radius: AppLayout.sixfoldWinningTileGlowRadius)
            .task(id: reduceMotion) { await flip() }
    }

    @MainActor
    private func flip() async {
        guard !reduceMotion, phase == .waiting else {
            phase = .settled
            return
        }

        let turnDuration = 126
        let glowDuration = 119
        do {
            try await animate(.edge, after: index * 110, duration: turnDuration)
            try await animate(.glow, after: turnDuration, duration: glowDuration)
            try await animate(.settled, after: glowDuration, duration: 115)
        } catch {
            // The board was dismissed or Reduce Motion changed.
        }
    }

    @MainActor
    private func animate(_ nextPhase: Phase, after delay: Int, duration: Int) async throws {
        try await Task.sleep(for: .milliseconds(delay))
        try Task.checkCancellation()
        withAnimation(.easeInOut(duration: Double(duration) / 1000)) {
            phase = nextPhase
        }
    }
}
