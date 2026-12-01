import SwiftUI

private struct LaunchSplashCompletionKey: EnvironmentKey {
    static let defaultValue = true
}

extension EnvironmentValues {
    var launchSplashDidComplete: Bool {
        get { self[LaunchSplashCompletionKey.self] }
        set { self[LaunchSplashCompletionKey.self] = newValue }
    }
}

struct LaunchSplashAnimationTiming: Equatable {
    let holdNanoseconds: UInt64
    let fadeDuration: Double
    let fadeNanoseconds: UInt64

    static let standard = LaunchSplashAnimationTiming(
        holdNanoseconds: 1_500_000_000,
        fadeDuration: 0.32,
        fadeNanoseconds: 320_000_000
    )

    static let reduceMotion = LaunchSplashAnimationTiming(
        holdNanoseconds: 900_000_000,
        fadeDuration: 0.2,
        fadeNanoseconds: 200_000_000
    )

    static func timing(reduceMotion: Bool) -> LaunchSplashAnimationTiming {
        reduceMotion ? .reduceMotion : .standard
    }
}

struct LaunchSplashLogoSizing {
    static func maxWidth(userInterfaceIdiom: UIUserInterfaceIdiom) -> CGFloat {
        let phoneWidth = AppLayout.brandSplashLogoWidth
        return userInterfaceIdiom == .pad ? phoneWidth * 2 : phoneWidth
    }
}

struct LaunchSplashView<Content: View>: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isShowingSplash = true
    @State private var contentOpacity = 0.0
    @State private var logoOpacity = 0.0
    @State private var logoScale = 0.86
    @State private var logoOffset: CGFloat = 12

    private let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        ZStack {
            content
                .opacity(contentOpacity)
                .allowsHitTesting(!isShowingSplash)
                .environment(\.launchSplashDidComplete, !isShowingSplash)

            if isShowingSplash {
                splash
                    .transition(.opacity)
            }
        }
        .task {
            await playLaunchAnimation()
        }
    }

    private var splash: some View {
        ZStack {
            Color.appSplashBackground

            Image(AppBrand.splashLogoAsset)
                .resizable()
                .scaledToFit()
                .frame(maxWidth: LaunchSplashLogoSizing.maxWidth(userInterfaceIdiom: UIDevice.current.userInterfaceIdiom))
                .accessibilityLabel(AppBrand.name)
                .opacity(logoOpacity)
                .scaleEffect(logoScale)
                .offset(y: logoOffset)
        }
        .ignoresSafeArea()
    }

    @MainActor
    private func playLaunchAnimation() async {
        let timing = LaunchSplashAnimationTiming.timing(reduceMotion: reduceMotion)

        if reduceMotion {
            contentOpacity = 1
            logoOpacity = 1
            try? await Task.sleep(nanoseconds: timing.holdNanoseconds)
            withAnimation(.easeOut(duration: timing.fadeDuration)) {
                isShowingSplash = false
            }
            return
        }

        withAnimation(.spring(response: 0.55, dampingFraction: 0.74)) {
            logoOpacity = 1
            logoScale = 1
            logoOffset = 0
        }

        try? await Task.sleep(nanoseconds: timing.holdNanoseconds)

        withAnimation(.easeInOut(duration: timing.fadeDuration)) {
            logoOpacity = 0
            logoScale = 1.06
            contentOpacity = 1
        }

        try? await Task.sleep(nanoseconds: timing.fadeNanoseconds)
        isShowingSplash = false
    }
}

#if DEBUG
#Preview {
    LaunchSplashView {
        HomeViewPreviewContainer()
    }
}
#endif
