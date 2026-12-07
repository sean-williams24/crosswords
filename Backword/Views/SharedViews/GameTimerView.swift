import SwiftUI

struct GameTimerView: View {
    let seconds: Int?
    let accent: Color

    var timeText: String {
        seconds?.formattedTimeHHMMSS ?? "–"
    }

    var body: some View {
        Label(timeText, systemImage: "timer")
            .font(AppFont.timedGameTimer)
            .monospacedDigit()
            .foregroundStyle(accent)
            .frame(maxWidth: .infinity)
            .accessibilityLabel("Elapsed time")
            .accessibilityValue(timeText)
    }
}
