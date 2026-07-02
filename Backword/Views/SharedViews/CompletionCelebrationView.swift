import SwiftUI

struct CompletionCelebrationLayout {
    let reduceMotion: Bool
    let tileCount: Int

    init(reduceMotion: Bool, tileCount: Int = 7) {
        self.reduceMotion = reduceMotion
        self.tileCount = reduceMotion ? 0 : tileCount
    }

    var sparkleCount: Int {
        reduceMotion ? 0 : 14
    }

    var bannerHeight: CGFloat {
        reduceMotion ? 132 : 190
    }

    var particleCanvasHeight: CGFloat {
        reduceMotion ? 56 : 118
    }

    func tileOffset(for index: Int, progress: Bool) -> CGSize {
        guard progress else {
            return CGSize(
                width: (CGFloat(index) - CGFloat(tileCount - 1) / 2) * -34,
                height: CGFloat((index % 3) - 1) * 28 + 36
            )
        }

        let center = CGFloat(tileCount - 1) / 2
        let horizontalSpacing: CGFloat = tileCount > 6 ? 44 : 48
        let verticalOffsets: [CGFloat] = [-22, -18, -21, -19, -22, -18, -21]
        return CGSize(
            width: (CGFloat(index) - center) * horizontalSpacing,
            height: verticalOffsets[index % verticalOffsets.count]
        )
    }

    func sparkleOffset(for index: Int, progress: Bool) -> CGSize {
        guard progress else { return .zero }

        let angle = Double(index) / Double(max(sparkleCount, 1)) * .pi * 2
        let radius = CGFloat(34 + (index % 4) * 14)
        return CGSize(width: cos(angle) * radius, height: sin(angle) * radius - 8)
    }
}

struct CompletionCelebrationView: View {
    let title: String
    let subtitle: String?
    let isActive: Bool
    let tileText: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var particlesReleased = false
    @State private var contentVisible = false
    @State private var pulse = false

    private var layout: CompletionCelebrationLayout {
        CompletionCelebrationLayout(reduceMotion: reduceMotion, tileCount: tileLetters.count)
    }

    init(title: String, subtitle: String?, isActive: Bool, tileText: String = "SOLVED!") {
        self.title = title
        self.subtitle = subtitle
        self.isActive = isActive
        self.tileText = tileText
    }

    var body: some View {
        VStack(spacing: 8) {
            ZStack {
                if reduceMotion {
                    reducedMotionMark
                } else {
                    sparkleLayer
                    tileLayer
                    checkmarkLayer
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: layout.particleCanvasHeight)
            .scaleEffect(pulse ? 1.04 : 1)

            Text(title)
                .font(AppFont.header(40))
                .foregroundColor(.appTextHeading)
                .minimumScaleFactor(0.75)
                .lineLimit(1)

            if let subtitle {
                Text(subtitle)
                    .font(AppFont.clueLabel(14))
                    .foregroundColor(.appTextSecondary)
                    .tracking(3)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: layout.bannerHeight)
        .opacity(contentVisible ? 1 : 0)
        .scaleEffect(contentVisible ? 1 : 0.92)
        .onAppear {
            if isActive {
                startAnimation()
            } else {
                showRestingState()
            }
        }
        .onChange(of: isActive) { _, active in
            if active {
                startAnimation()
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var tileLayer: some View {
        ZStack {
            ForEach(0..<layout.tileCount, id: \.self) { index in
                completionTile(index: index)
                    .offset(layout.tileOffset(for: index, progress: particlesReleased))
                    .rotationEffect(.degrees(particlesReleased ? Double(index - 3) * 4 : Double(index - 3) * -18))
                    .opacity(particlesReleased ? 1 : 0)
                    .animation(
                        .spring(response: 0.54, dampingFraction: 0.72)
                            .delay(Double(index) * 0.035),
                        value: particlesReleased
                    )
            }
        }
    }

    private var sparkleLayer: some View {
        ZStack {
            ForEach(0..<layout.sparkleCount, id: \.self) { index in
                SparkleShape()
                    .fill(index.isMultiple(of: 3) ? Color.solvedGold : Color.appAccent)
                    .frame(width: sparkleSize(for: index), height: sparkleSize(for: index))
                    .offset(layout.sparkleOffset(for: index, progress: particlesReleased))
                    .scaleEffect(particlesReleased ? 1 : 0.2)
                    .opacity(particlesReleased ? 0 : 0.9)
                    .animation(
                        .easeOut(duration: 0.72)
                            .delay(0.28 + Double(index % 5) * 0.035),
                        value: particlesReleased
                    )
            }
        }
    }

    private var checkmarkLayer: some View {
        Image(systemName: "checkmark.circle.fill")
            .font(.system(size: 34, weight: .bold))
            .foregroundColor(.appCorrect)
            .background(
                Circle()
                    .fill(Color.appSurface)
                    .frame(width: 38, height: 38)
            )
            .offset(y: 34)
            .scaleEffect(particlesReleased ? 1 : 0.4)
            .opacity(particlesReleased ? 1 : 0)
            .animation(.spring(response: 0.45, dampingFraction: 0.62).delay(0.36), value: particlesReleased)
    }

    private var reducedMotionMark: some View {
        Image(systemName: "checkmark.circle.fill")
            .font(.system(size: 42, weight: .bold))
            .foregroundColor(.appCorrect)
            .opacity(contentVisible ? 1 : 0)
    }

    private func completionTile(index: Int) -> some View {
        Text(tileLetters[index % tileLetters.count])
            .font(AppFont.clueLabel(18))
            .foregroundColor(.appTextPrimary)
            .frame(width: 38, height: 38)
            .background(Color.appSurface)
            .overlay(
                RoundedRectangle(cornerRadius: AppLayout.cellCornerRadius)
                    .strokeBorder(Color.appTextHeading, lineWidth: 1.4)
            )
            .clipShape(RoundedRectangle(cornerRadius: AppLayout.cellCornerRadius))
            .shadow(color: Color.appTextHeading.opacity(0.14), radius: 8, x: 0, y: 4)
    }

    private var tileLetters: [String] {
        let characters = tileText.uppercased().map { String($0) }
        return characters.isEmpty ? ["S", "O", "L", "V", "E", "D", "!"] : characters
    }

    private func sparkleSize(for index: Int) -> CGFloat {
        CGFloat(7 + (index % 3) * 3)
    }

    private func startAnimation() {
        if reduceMotion {
            withAnimation(.easeOut(duration: 0.28)) {
                contentVisible = true
                particlesReleased = true
            }
            return
        }

        contentVisible = false
        particlesReleased = false
        pulse = false

        withAnimation(.spring(response: 0.5, dampingFraction: 0.78)) {
            contentVisible = true
        }

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) {
            particlesReleased = true
        }

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.62) {
            withAnimation(.easeInOut(duration: 0.22).repeatCount(2, autoreverses: true)) {
                pulse = true
            }
        }
    }

    private func showRestingState() {
        contentVisible = true
        particlesReleased = true
        pulse = false
    }
}

private struct SparkleShape: Shape {
    func path(in rect: CGRect) -> Path {
        let center = CGPoint(x: rect.midX, y: rect.midY)
        let longRadius = min(rect.width, rect.height) / 2
        let shortRadius = longRadius * 0.28

        var path = Path()
        for index in 0..<8 {
            let angle = CGFloat(index) * .pi / 4 - .pi / 2
            let radius = index.isMultiple(of: 2) ? longRadius : shortRadius
            let point = CGPoint(
                x: center.x + cos(angle) * radius,
                y: center.y + sin(angle) * radius
            )

            if index == 0 {
                path.move(to: point)
            } else {
                path.addLine(to: point)
            }
        }
        path.closeSubpath()
        return path
    }
}

#Preview {
    VStack {
        CompletionCelebrationView(title: "Solved!", subtitle: "PUZZLE #42", isActive: true)
        Spacer()
    }
    .padding(.horizontal, AppLayout.screenPadding)
    .background(AppBackgroundGradient())
}
