import SwiftUI

/// Keeps the title first and moves a streak beside the issue when the top row is full.
struct HomeGameDetailedHeadingLayout: Layout {
    let horizontalSpacing: CGFloat
    let titleIssueSpacing: CGFloat
    let titleStreakSpacing: CGFloat
    var minimumHeight: CGFloat = 0
    var layoutDirection: LayoutDirection = .leftToRight

    struct Frames {
        let size: CGSize
        let title: CGRect
        let issue: CGRect
        let streak: CGRect
        let streakBesideTitle: Bool
    }

    func frames(width: CGFloat, title: CGSize, idealTitleWidth: CGFloat,
                issue: CGSize, streak: CGSize) -> Frames {
        let hasStreak = streak.width > 0 && streak.height > 0
        let besideTitle = hasStreak && idealTitleWidth + horizontalSpacing + streak.width <= width
        let titleWidth = besideTitle ? max(0, width - horizontalSpacing - streak.width) : width
        let firstRowHeight = besideTitle ? max(title.height, streak.height) : title.height
        let secondRowHeight = besideTitle ? issue.height : max(issue.height, streak.height)
        let spacing = secondRowHeight == 0 ? 0 : hasStreak && !besideTitle ? titleStreakSpacing : titleIssueSpacing
        let height = max(minimumHeight, firstRowHeight + spacing + secondRowHeight)

        func rect(x: CGFloat, y: CGFloat, size: CGSize) -> CGRect {
            CGRect(x: layoutDirection == .rightToLeft ? width - x - size.width : x,
                   y: y, width: size.width, height: size.height)
        }

        return Frames(
            size: CGSize(width: width, height: height),
            title: rect(x: 0, y: 0, size: CGSize(width: titleWidth, height: title.height)),
            issue: rect(x: 0, y: height - issue.height, size: issue),
            streak: rect(x: width - streak.width, y: besideTitle ? 0 : height - streak.height, size: streak),
            streakBesideTitle: besideTitle
        )
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        measure(proposal: proposal, subviews: subviews).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let frames = measure(proposal: ProposedViewSize(width: bounds.width, height: nil), subviews: subviews)
        for (subview, frame) in zip(subviews, [frames.title, frames.issue, frames.streak]) {
            subview.place(at: CGPoint(x: bounds.minX + frame.minX, y: bounds.minY + frame.minY),
                          anchor: UnitPoint(x: 0, y: 0), proposal: ProposedViewSize(frame.size))
        }
    }

    private func measure(proposal: ProposedViewSize, subviews: Subviews) -> Frames {
        guard subviews.count == 3 else {
            return frames(width: proposal.width ?? 0, title: .zero, idealTitleWidth: 0, issue: .zero, streak: .zero)
        }
        let idealTitle = subviews[0].sizeThatFits(.unspecified)
        let issue = subviews[1].sizeThatFits(.unspecified)
        let streak = subviews[2].sizeThatFits(.unspecified)
        let width = proposal.width ?? max(idealTitle.width, issue.width) + (streak.width > 0 ? horizontalSpacing + streak.width : 0)
        let title = subviews[0].sizeThatFits(ProposedViewSize(width: width, height: nil))
        return frames(width: width, title: title, idealTitleWidth: idealTitle.width, issue: issue, streak: streak)
    }
}
