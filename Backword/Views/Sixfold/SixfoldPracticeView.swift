#if DEBUG
import SwiftUI

struct SixfoldPracticeView: View {
    @StateObject private var model = SixfoldViewModel()

    var body: some View {
        SixfoldView(viewModel: model)
    }
}
#endif
