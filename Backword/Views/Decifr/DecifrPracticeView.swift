#if DEBUG
import SwiftUI

struct DecifrPracticeView: View {
    @StateObject private var model = DecifrViewModel()

    var body: some View {
        DecifrView(viewModel: model)
    }
}
#endif
