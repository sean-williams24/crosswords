import SwiftUI

struct GameCompletionControls<Countdown: View>: View {
    let result: PuzzleShareResult?
    var foregroundColor: Color = .appTextPrimary
    @ViewBuilder let countdown: Countdown

    var body: some View {
        VStack(spacing: AppLayout.dailyCompletionCardSpacing) {
            if let result {
                PuzzleResultShareButton(result: result, foregroundColor: foregroundColor)
                    .padding(.horizontal, AppLayout.screenPadding)
                DailyGameCompletionActions()
            }

            countdown
        }
    }
}
