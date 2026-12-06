import SwiftUI

struct ActivePlayTimingModifier: ViewModifier {
    @Environment(\.scenePhase) private var scenePhase
    @State private var isOnScreen = false

    let isPlayable: Bool
    let setRunning: (Bool) -> Void

    private var shouldRun: Bool {
        isOnScreen && isPlayable && scenePhase == .active
    }

    func body(content: Content) -> some View {
        content
            .onAppear { isOnScreen = true }
            .onChange(of: shouldRun) { _, running in setRunning(running) }
            .onDisappear {
                isOnScreen = false
                setRunning(false)
            }
    }
}
