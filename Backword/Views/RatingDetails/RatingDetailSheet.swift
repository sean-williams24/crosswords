import SwiftUI

struct RatingDetailSheet: View {
    nonisolated static let title = "Stats"

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @EnvironmentObject private var accountService: AccountService
    @Environment(\.dismiss) private var dismiss
    @StateObject private var dailyProgress = ProfileDailyProgressViewModel()
    @State private var animates = false
    @State private var showDailyIntervlsGuide = false
    @ScaledMetric private var columnWidth: CGFloat = 60
    @ScaledMetric private var scrollingColumnWidth: CGFloat = 70
    @ScaledMetric private var totalColumnWidth: CGFloat = 30
    @ScaledMetric private var dateColumnWidth: CGFloat = 80
    @ScaledMetric private var dailyColumnWidth: CGFloat = 60

    let rating: OverallRating
    let isPro: Bool
    var onDismiss: (() -> Void)? = nil

    private var tier: RatingTier { rating.tier(isPro: isPro) }
    private var fraction: Double { rating.fraction(isPro: isPro) }
    private var anagramReleased: Bool { UserDefaults.standard.string(forKey: "Anagram.firstReleaseDate") != nil }
    
    // Full 14-day calendar, most recent first. Days with no recorded activity default to zero scores.
    private var recentDays: [DailyScore] {
        let scoreMap = Dictionary(uniqueKeysWithValues: rating.dailyScores.map { ($0.date, $0) })
        return (0..<14).compactMap { offset -> DailyScore? in
            guard let dateStr = ContentReleaseCalendar().dailyDateString(offsetByDays: -offset) else { return nil }
            return scoreMap[dateStr] ?? DailyScore(date: dateStr, dailyCrossword: 0, weeklyCrossword: nil, backword: 0)
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView(showsIndicators: false) {
                VStack(spacing: 28) {
                    ProfileDailyProgressView(snapshot: dailyProgress.snapshot)
                        .padding(.horizontal, AppLayout.screenPadding)
                    dailyIntervlsGuideButton
                        .padding(.horizontal, AppLayout.screenPadding)
                    tierHero
                        .padding(.horizontal, AppLayout.screenPadding)
                    RatingScoringGuideView()
                        .padding(.horizontal, AppLayout.screenPadding)
                    ratingFooterSection
                }
                .padding(.top, 8)
            }
            .background {
                ZStack(alignment: .bottom) {
                    AppBackgroundGradient()

//                    Color.appSurface
//                        .frame(height: RatingDetailSheetLayout.footerSurfaceExtension)
//                        .ignoresSafeArea(edges: .bottom)
                }
            }
            .ignoresSafeArea(edges: .bottom)
            .navigationTitle(Self.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.appBackground, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { close() } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundColor(.appTextSecondary)
                    }
                }
            }
        }
        .allowsHitTesting(!showDailyIntervlsGuide)
        .accessibilityHidden(showDailyIntervlsGuide)
        .blur(radius: showDailyIntervlsGuide ? AppLayout.dailyIntervlsGuideScreenBlurRadius : 0)
        .overlay {
            if showDailyIntervlsGuide {
                DailyIntervlsGuideView(isPro: isPro, dismiss: { showDailyIntervlsGuide = false })
                    .transition(.opacity)
            }
        }
        .interactiveDismissDisabled(showDailyIntervlsGuide)
        .animation(reduceMotion ? nil : .easeInOut(duration: 0.2), value: showDailyIntervlsGuide)
        .task {
            while !Task.isCancelled {
                dailyProgress.refresh()
                do { try await Task.sleep(for: .seconds(30)) } catch { break }
            }
        }
        .onChange(of: accountService.isSyncing) { _ in dailyProgress.refresh() }
        .onChange(of: accountService.userID) { _ in dailyProgress.refresh() }
        .onAppear {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                withAnimation(.spring(response: 0.8, dampingFraction: 0.75)) {
                    animates = true
                }
            }
        }
    }

    private var dailyIntervlsGuideButton: some View {
        Button {
            showDailyIntervlsGuide = true
        } label: {
            Label("Daily Intervls guide", systemImage: "book")
                .font(AppFont.body())
                .frame(maxWidth: .infinity, minHeight: AppLayout.minimumTouchTarget, alignment: .leading)
                .padding(.horizontal, AppLayout.screenPadding)
                .padding(.vertical, AppLayout.homeDailyMarkerSpacing)
                .foregroundStyle(Color.appAccent)
                .background(Color.appSurface, in: RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        }
        .buttonStyle(.plain)
    }

    private var ratingFooterSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            breakdownHeader

            breakdownTable
                .padding(.bottom, 40)
                .background(Color.appSurface)
        }
    }

    private func close() {
        if let onDismiss {
            onDismiss()
        } else {
            dismiss()
        }
    }

    // MARK: - Tier Hero

    private var tierHero: some View {
        VStack(spacing: 16) {
            // Tier badge
            VStack(spacing: 6) {
                if tier == .virtuoso {
                    Text(tier.displayName.uppercased())
                        .font(AppFont.header(28))
                        .tracking(3)
                        .foregroundStyle(tier.gradient)
                } else {
                    Text(tier.displayName.uppercased())
                        .font(AppFont.header(20))
                        .tracking(3)
                        .foregroundColor(tier.color)
                }

                Text("\(rating.totalPoints(isPro: isPro)) / \(rating.maxPoints(isPro: isPro)) pts")
                    .font(AppFont.caption())
                    .foregroundColor(.appTextHeading)
            }
            .minimumScaleFactor(0.5)
            .lineLimit(1)

            // Large progress bar
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    // Bar track (16pt, centered vertically in the ZStack)
                    Capsule()
                        .fill(Color.appSurface)
                        .frame(height: 16)

                    // Gradient fill, masked to filled portion
                    Rectangle()
                        .fill(barGradient)
                        .frame(height: 16)
                        .mask(alignment: .leading) {
                            Capsule()
                                .frame(width: animates ? max(geo.size.width * CGFloat(fraction), 8) : 8)
                        }

                    // Tier threshold markers
                    ForEach(RatingTier.allCases.dropFirst(), id: \.displayName) { t in
                        Capsule()
                            .fill(Color.appTextHeading.opacity(0.6))
                            .frame(width: 2, height: 16)
                            .offset(x: geo.size.width * CGFloat(t.threshold) - 1)
                    }

                    // Dot (28pt — protrudes above/below the 16pt bar)
                    ZStack {
                        Circle()
                            .fill(tier.color.opacity(0.3))
                            .frame(width: 28, height: 28)
                        Circle()
                            .strokeBorder(tier.color, lineWidth: 2.5)
                            .frame(width: 20, height: 20)
                        Circle()
                            .fill(.white)
                            .frame(width: 10, height: 10)
                    }
                    .shadow(color: tier.color.opacity(0.5), radius: 5, x: 0, y: 0)
                    .offset(x: animates ? max(geo.size.width * CGFloat(fraction) - 14, 0) : 0)
                }
            }
            .frame(height: 28)

            // Tier scale labels
            if dynamicTypeSize > .medium {
                VStack {
                    ForEach(RatingTier.allCases.reversed(), id: \.displayName) { t in
                        ratingLevels(t)
                    }
                }
            } else {
                HStack(spacing: 4) {
                    ForEach(RatingTier.allCases, id: \.displayName) { t in
                        ratingLevels(t)
                    }
                }
            }
        }
        .padding(20)
        .background(Color.appSurface)
        .clipShape(RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius))
        .overlay(
            RoundedRectangle(cornerRadius: AppLayout.cardCornerRadius)
                .strokeBorder(.clear)
        )
    }

    private func ratingLevels(_ t: RatingTier) -> some View {
        Text(t.displayName)
            .font(AppFont.clueLabel(10))
            .foregroundColor(t == tier ? t.color : .appTextSecondary.opacity(0.5))
            .frame(maxWidth: .infinity)
            .lineLimit(1)
    }

    // MARK: - Day-by-Day Breakdown

    private var breakdownTitle: some View {
        Text("LAST 14 DAYS")
            .font(AppFont.clueLabel(12))
            .foregroundColor(.appAccent)
            .tracking(2)
            .padding(.leading, AppLayout.screenPadding)
    }

    private var verticalTitle: some View {
        VStack(alignment: .leading) {
            breakdownTitle
            HStack {
                Spacer()
                scrollLabel
            }
        }
    }

    private var horizontalTitle: some View {
        HStack(spacing: 0){
            breakdownTitle
            Spacer()
            scrollLabel
        }
    }

    @ViewBuilder
    private var scrollLabel: some View {
        Text("Scroll")
            .font(AppFont.clueLabel(8))
            .offset(x: 14)
        Image(systemName: "arrow.right")
            .font(AppFont.clueLabel(10))
            .padding(.horizontal, AppLayout.screenPadding)
    }

    @ViewBuilder
    private var breakdownHeader: some View {
        if useHorizontalScroll {
            ViewThatFits {
                horizontalTitle
                verticalTitle
            }
        } else {
            breakdownTitle
        }
    }

    private var breakdownTable: some View {
        let isScrolling = useHorizontalScroll
        return RatingBreakdownTableLayout(isScrolling: isScrolling, isPro: isPro) {
            HStack(alignment: .center, spacing: 0) {
                Text("Date")
                    .frame(maxWidth: isScrolling ? .none : .infinity, alignment: .leading)
                    .frame(width: isScrolling ? dateColumnWidth : .none, alignment: .leading)

                Text("Quick")
                    .frame(width: isScrolling ? dailyColumnWidth : columnWidth, alignment: .center)

                if isPro {
                    Text("Weekly")
                        .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
                }

                Text("Backword")
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)

                Text("Midword")
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
                if anagramReleased {
                    Text("Anagram")
                        .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
                }

                Text("Decifr")
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)

                Text("Total")
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)

            }
            .font(AppFont.clueLabel(10))
            .foregroundColor(.appTextSecondary)
            .tracking(1)
            .padding(.leading, AppLayout.statsHistoryRowInset)
            .padding(.vertical, 8)
            .padding(.top, 8)

            Divider().background(Color.appGridLine)

            ForEach(Array(recentDays.enumerated()), id: \.element.date) { idx, day in
                breakdownRow(day: day, isScrolling: isScrolling)

                if idx < recentDays.count - 1 {
                    Divider().background(Color.appGridLine.opacity(0.5))
                }
            }
        }
    }

    private var useHorizontalScroll: Bool {
        sizeClass == .compact || dynamicTypeSize >= .medium
    }

    private func breakdownRow(day: DailyScore, isScrolling: Bool) -> some View {
        let weeklyScore = isPro ? (day.weeklyCrossword ?? 0) : 0
        let total = day.dailyCrossword + weeklyScore + day.backword + day.midword + day.anagram + (day.decifr ?? 0)
        let isToday = day.date == ContentReleaseCalendar().dailyDateString
        let hasWeekly = day.weeklyCrossword != nil

        return HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 1) {
                Text(formattedDate(day.date))
                    .font(AppFont.body(13))
                    .foregroundColor(isToday ? .appAccent : .appTextPrimary)

                if isToday {
                    Text("TODAY")
                        .font(AppFont.clueLabel(9))
                        .foregroundColor(.appAccent)
                        .tracking(1)
                }
            }
            .frame(maxWidth: isScrolling ? .none : .infinity, alignment: .leading)
            .frame(width: isScrolling ? dateColumnWidth : .none, alignment: .leading)

            ScoreChipView(score: day.dailyCrossword)
                .frame(width: isScrolling ? dailyColumnWidth : columnWidth, alignment: .center)

            if isPro {
                if hasWeekly {
                    ScoreChipView(score: day.weeklyCrossword ?? 0)
                        .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
                } else {
                    Text("—")
                        .font(AppFont.clueLabel(12))
                        .foregroundColor(.appTextSecondary.opacity(0.3))
                        .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
                }
            }

            ScoreChipView(score: day.backword)
                .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)

            if day.date >= OverallRating.midwordLaunchDate {
                ScoreChipView(score: day.midword)
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
            } else {
                Text("—")
                    .foregroundColor(.appTextSecondary)
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
            }
            if anagramReleased {
                ScoreChipView(score: day.anagram)
                    .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
            }

            Group {
                if let score = day.decifr {
                    ScoreChipView(score: score)
                } else {
                    Text("—").foregroundColor(.appTextSecondary)
                }
            }
            .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)

            Text("\(total)")
                .font(AppFont.clueLabel(13))
                .foregroundColor(total > 0 ? .appTextPrimary : .appTextSecondary.opacity(0.4))
                .frame(width: isScrolling ? scrollingColumnWidth : columnWidth, alignment: .center)
        }
        .padding(.leading, AppLayout.statsHistoryRowInset)
        .padding(.vertical, 10)
    }

    // MARK: - Helpers

    private var barGradient: LinearGradient {
        LinearGradient(
            stops: [
                .init(color: .white, location: 0.0),
                .init(color: Color(white: 0.72), location: 1.0 / 7.0),
                .init(color: RatingTier.novice.color.opacity(0.6), location: 2.0 / 7.0),
                .init(color: RatingTier.scribe.color, location: 3.0 / 7.0),
                .init(color: RatingTier.linguist.color, location: 4.0 / 7.0),
                .init(color: RatingTier.grandmaster.color, location: 5.0 / 7.0),
                .init(color: Color(red: 0.95, green: 0.8, blue: 0.3), location: 6.0 / 7.0),
                .init(color: Color(red: 0.85, green: 0.55, blue: 0.15), location: 1.0)
            ],
            startPoint: .leading,
            endPoint: .trailing
        )
    }

    private func formattedDate(_ dateString: String) -> String {
        let inFmt = DateFormatter()
        inFmt.dateFormat = "yyyy-MM-dd"
        guard let date = inFmt.date(from: dateString) else { return dateString }
        let outFmt = DateFormatter()
        outFmt.dateFormat = "EEE, MMM d"
        return outFmt.string(from: date)
    }
}

// MARK: - Preview

#Preview {
    var r = OverallRating()
    let scores = [5, 3, 5, 0, 4, 5, 2, 5, 5, 1, 3, 5, 4, 5]
    for (i, score) in scores.enumerated() {
        let ds = ContentReleaseCalendar().dailyDateString(offsetByDays: -i)!
        r.upsertDailyCrossword(score: score, date: ds)
        r.upsertBackword(score: max(0, score - 1), date: ds)
    }
    return RatingDetailSheet(rating: r, isPro: false) {}
        .environmentObject(AccountService())
        .environmentObject(StoreService())
}

enum RatingDetailSheetLayout {
    static let footerSurfaceExtension: CGFloat = 128
}
