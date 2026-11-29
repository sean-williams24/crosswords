import SwiftUI

struct BackwordLetterCell: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let letter: Character?
    var inputLetter: Character?  = nil
    var isCursor: Bool = false
    var isNew: Bool = false
    var isCorrect: Bool = false
    var isFailed: Bool = false
    var isCelebrating: Bool = false
    var size: CGFloat = 44
    var isBonus: Bool = false
    var correctCellStyle: BackwordCorrectCellStyle = .game
    var cornerRadius: CGFloat = 6
    var accentColor: Color = .appAccent
    var surfaceColor: Color = .appSurface
    var textColor: Color = .appTextPrimary
    var correctColor: Color = .appCorrect
    var failedColor: Color = .appGaveUp
    var inactiveBorderColor: Color = .appGridLine

    @State private var flashed = false
    @State private var isBonusPopped = false

    private var displayLetter: Character? { letter ?? inputLetter }
    private var animatesBonus: Bool { isBonus && isNew && !reduceMotion }

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: cornerRadius)
                .fill(cellBackground)
                .environment(\.colorScheme, resolvedCellColorScheme)

            // Border — pulsing sub-view when cursor, static otherwise
            if isCursor {
                PulsingBorder(size: size, cornerRadius: cornerRadius, accentColor: accentColor)
            } else {
                RoundedRectangle(cornerRadius: cornerRadius)
                    .strokeBorder(staticBorderColor, lineWidth: isBonus ? 2 : 1.5)
            }

            if let ch = displayLetter {
                letterText(ch)
            } else if isCursor {
                PulsingUnderscore(size: size, textColor: textColor)
            } else {
                Text("_")
                    .font(AppFont.gridLetter(size * 0.38))
                    .foregroundColor(.appTextSecondary.opacity(0.4))
            }
        }
        .frame(width: size, height: size)
        .overlay(alignment: .topTrailing) {
            if isBonus {
                Image(systemName: "sparkles")
                    .font(AppFont.body(size * 0.24))
                    .foregroundColor(.solvedGold)
                    .padding(size * 0.09)
                    .accessibilityHidden(true)
            }
        }
        .scaleEffect(isBonusPopped && !reduceMotion ? 1.14 : 1)
        .animation(.easeInOut(duration: 0.28), value: isCelebrating)
        .onChange(of: isNew) { _, newValue in
            guard newValue, !isBonus else { return }
            flashed = true
            Task {
                try? await Task.sleep(nanoseconds: 500_000_000)
                flashed = false
            }
        }
        .task(id: animatesBonus) {
            isBonusPopped = false
            guard animatesBonus else { return }
            withAnimation(.easeOut(duration: 0.16)) { isBonusPopped = true }
            try? await Task.sleep(for: .milliseconds(160))
            guard !Task.isCancelled else { return }
            withAnimation(.spring(response: 0.3, dampingFraction: 0.65)) { isBonusPopped = false }
        }
    }

    private var cellBackground: Color {
        if isFailed { return failedColor.opacity(0.15) }
        if isCorrect {
            return correctCellStyle == .whiteHomeCard ? .appSurface : correctColor.opacity(0.15)
        }
        if isBonus { return .solvedGold.opacity(0.16) }
        if flashed { return accentColor.opacity(0.25) }
        if letter != nil || inputLetter != nil { return surfaceColor }
        return surfaceColor.opacity(0.5)
    }

    private var staticBorderColor: Color {
        if isFailed { return failedColor.opacity(0.75) }
        if isCelebrating { return accentColor }
        if isCorrect { return correctColor.opacity(0.6) }
        if isBonus { return .solvedGold }
        if flashed { return accentColor }
        if letter != nil { return accentColor.opacity(0.5) }
        if inputLetter != nil { return textColor.opacity(0.5) }
        return inactiveBorderColor
    }

    private func letterText(_ character: Character) -> some View {
        Text(String(character))
            .font(AppFont.gridLetter(size * 0.45))
            .foregroundColor(textColor)
            .accessibilityLabel(isBonus ? "\(character), free letter" : String(character))
            .environment(\.colorScheme, resolvedCellColorScheme)
            .transition(.scale(scale: 0.4).combined(with: .opacity))
    }

    private var resolvedCellColorScheme: ColorScheme {
        isCorrect && correctCellStyle == .whiteHomeCard ? .light : colorScheme
    }
}

// MARK: - Pulsing sub-views (only in hierarchy when isCursor == true)

private struct PulsingBorder: View {
    let size: CGFloat
    let cornerRadius: CGFloat
    var accentColor: Color = .appAccent
    @State private var pulse = false

    var body: some View {
        RoundedRectangle(cornerRadius: cornerRadius)
            .strokeBorder(accentColor.opacity(pulse ? 1 : 0.4), lineWidth: pulse ? 2 : 1.5)
            .onAppear {
                withAnimation(.easeInOut(duration: 0.6).repeatForever(autoreverses: true)) {
                    pulse = true
                }
            }
    }
}

private struct PulsingUnderscore: View {
    let size: CGFloat
    let textColor: Color
    @State private var pulse = false

    var body: some View {
        Text("_")
            .font(AppFont.gridLetter(size * 0.38))
            .foregroundColor(textColor.opacity(pulse ? 1 : 0.2))
            .onAppear {
                withAnimation(.easeInOut(duration: 0.6).repeatForever(autoreverses: true)) {
                    pulse = true
                }
            }
    }
}
