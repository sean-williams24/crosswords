import SwiftUI

/// Keeps wide dashboards expanded while smaller windows adapt to available height.
struct HomeDashboardView<Expanded: View, Compact: View>: View {
    let usesTwoColumns: Bool
    var scrollsExpandedContent = false
    var scrollToTopTrigger = 0
    @ViewBuilder var expanded: () -> Expanded
    @ViewBuilder var compact: () -> Compact

    private enum ScrollAnchor: Hashable { case top }

    var body: some View {
        ViewThatFits(in: .vertical) {
            if usesTwoColumns && !scrollsExpandedContent {
                expanded()
                    .fixedSize(horizontal: false, vertical: true)
            }

            ScrollViewReader { proxy in
                ScrollView {
                    Group {
                        if scrollsExpandedContent {
                            expanded()
                        } else {
                            compact()
                        }
                    }
                    .id(ScrollAnchor.top)
                }
                .scrollIndicators(.hidden)
                .task(id: scrollToTopTrigger) {
                    guard scrollToTopTrigger > 0 else { return }
                    // The daily markers otherwise may still be above the viewport
                    // after returning from a game near the bottom of Home. Yield
                    // so the anchor is registered even if Home just reappeared.
                    await Task.yield()
                    guard !Task.isCancelled else { return }
                    proxy.scrollTo(ScrollAnchor.top, anchor: .top)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }
}
