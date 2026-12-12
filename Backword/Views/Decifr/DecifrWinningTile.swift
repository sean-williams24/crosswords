import SwiftUI

enum DecifrWinReveal {
    private static let stagger = 110
    static let turn = 126
    static let glow = 119
    static let settle = 115

    static func startDelay(for index: Int) -> Int {
        index * stagger
    }

    @MainActor static var totalMilliseconds: Int {
        startDelay(for: DecifrViewModel.wordLength - 1) + turn + glow + settle
    }
}

struct DecifrWinningTile<Tile: View>: View {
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
            .scaleEffect(glows ? AppLayout.decifrWinningTileScale : 1)
            .offset(y: glows ? -AppLayout.decifrWinningTileLift : 0)
            .shadow(color: Color.decifrRightPlace.opacity(glows ? 0.7 : 0), radius: AppLayout.decifrWinningTileGlowRadius)
            .task(id: reduceMotion) { await flip() }
    }

    @MainActor
    private func flip() async {
        guard !reduceMotion, phase == .waiting else {
            phase = .settled
            return
        }

        do {
            try await animate(.edge, after: DecifrWinReveal.startDelay(for: index), duration: DecifrWinReveal.turn)
            try await animate(.glow, after: DecifrWinReveal.turn, duration: DecifrWinReveal.glow)
            try await animate(.settled, after: DecifrWinReveal.glow, duration: DecifrWinReveal.settle)
        } catch {
            // The tile disappeared or Reduce Motion changed.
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
