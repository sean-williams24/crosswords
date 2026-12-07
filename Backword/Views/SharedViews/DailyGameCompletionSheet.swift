import SwiftUI

struct DailyCompletionNavigation {
    let actions: @MainActor () -> [DailyCompletionAction]
    let open: @MainActor (DailyCompletionAction) -> Void
}

private struct DailyCompletionNavigationKey: EnvironmentKey {
    static let defaultValue: DailyCompletionNavigation? = nil
}

extension EnvironmentValues {
    var dailyCompletionNavigation: DailyCompletionNavigation? {
        get { self[DailyCompletionNavigationKey.self] }
        set { self[DailyCompletionNavigationKey.self] = newValue }
    }
}

extension View {
    func dailyGameCompletionSheet<Sheet: View>(
        isPresented: Binding<Bool>,
        onDismiss: @escaping () -> Void,
        @ViewBuilder content: @escaping () -> Sheet
    ) -> some View {
        modifier(DailyGameCompletionSheet(
            isPresented: isPresented,
            onDismiss: onDismiss,
            sheetContent: content
        ))
    }
}

private struct DailyGameCompletionSheet<Sheet: View>: ViewModifier {
    @Environment(\.dailyCompletionNavigation) private var navigation
    @Binding var isPresented: Bool
    let onDismiss: () -> Void
    let sheetContent: () -> Sheet
    @State private var openAfterDismissal: (() -> Void)?

    func body(content: Content) -> some View {
        content.sheet(isPresented: $isPresented, onDismiss: didDismiss) {
            sheetContent()
                .environment(\.dailyCompletionNavigation, sheetNavigation)
        }
    }

    private var sheetNavigation: DailyCompletionNavigation? {
        navigation.map { navigation in
            DailyCompletionNavigation(actions: navigation.actions, open: { action in
                openAfterDismissal = { navigation.open(action) }
                isPresented = false
            })
        }
    }

    private func didDismiss() {
        let open = openAfterDismissal
        openAfterDismissal = nil
        if let open {
            open()
        } else {
            onDismiss()
        }
    }
}
