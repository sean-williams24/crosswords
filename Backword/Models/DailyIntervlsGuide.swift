import Foundation

enum DailyIntervlsGuideStep: Equatable {
    case gameplay
    case scoring

    var title: String {
        switch self {
        case .gameplay: return "Your Daily Intervls"
        case .scoring: return "Points and Rating"
        }
    }

    static let gameplayIntroduction = "Complete all four daily games before midnight, score a maximum of 20 points."

    static let ratingBulletPoints = [
        "Your rating is based on the points you earned over the last \(OverallRating.windowDays) days.",
        "Play your Daily Intervls and Decifr to earn points toward the highest tier.",
        "Each new day replaces the oldest."
    ]

    func actionTitle(isOnboarding: Bool) -> String {
        switch self {
        case .gameplay: return "OK"
        case .scoring: return isOnboarding ? "Lets play" : "Done"
        }
    }
}

struct DailyIntervlsRatingExample {
    let fraction: Double
    let maximumPoints: Int

    init(fraction: Double, isPro: Bool) {
        self.fraction = min(max(fraction, 0), 1)
        let dailyPoints = OverallRating.windowDays
            * (DailyChallengeSnapshot.maximumDailyPoints + DecifrDailyPuzzle.points(forWinningGuess: 1))
        maximumPoints = dailyPoints + (isPro ? RatingGameCategory.weeklyCrossword.maxPoints : 0)
    }

    var points: Int { Int((Double(maximumPoints) * fraction).rounded(.down)) }
    var tier: RatingTier { RatingTier.forFraction(Double(points) / Double(maximumPoints)) }

    func labelOpacity(for tier: RatingTier) -> Double {
        let fadeIn = tier == .novice ? 1 : tierFadeProgress(at: tier.threshold)
        let fadeOut = tier == .virtuoso ? 0 : tierFadeProgress(at: tier.nextThreshold)
        return fadeIn - fadeOut
    }

    private func tierFadeProgress(at threshold: Double) -> Double {
        let maximum = Double(maximumPoints)
        let start = ceil(threshold * maximum) / maximum
        let progress = min(max((fraction - start) / 0.05, 0), 1)
        return progress * progress * (3 - 2 * progress)
    }
}
