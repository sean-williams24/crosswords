import { useEffect, useMemo, useRef, useState } from "react";
import { Footer } from "../components/Footer";
import { createAnagramRepository } from "../features/anagram/repository";
import { createAnagramStorage } from "../features/anagram/storage";
import { useAuth } from "../features/auth/AuthProvider";
import { localDateString } from "../features/backword/date";
import { GameMenu } from "../features/backword/components/GameMenu";
import { DailyIntervlsGuide } from "../features/home/DailyIntervlsGuide";
import { ProfileDailyProgress } from "../features/profile/ProfileDailyProgress";
import { buildPlayerProfileRating, formatProfileDate, midwordLaunchDate, tierThresholds } from "../features/profile/profileRating";
import { loadLocalProfileRecords } from "../features/profile/profileRecords";
import { refreshPlayerProgress } from "../features/profile/refreshPlayerProgress";
import { useDecifrHistory } from "../features/sixLetter/useDecifrHistory";

type AccountProgress = {
  userId: string;
  records: Awaited<ReturnType<typeof refreshPlayerProgress>>;
};

export function PlayerStatsPage() {
  const { ready, user, entitlement, refreshEntitlement } = useAuth();
  const userId = user?.id;
  const [accountProgress, setAccountProgress] = useState<AccountProgress | null>(null);
  const [showsDailyIntervlsGuide, setShowsDailyIntervlsGuide] = useState(false);
  const dailyIntervlsGuideButton = useRef<HTMLButtonElement>(null);
  const [anagramFirstRelease, setAnagramFirstRelease] = useState(() => createAnagramStorage().firstReleaseDate());
  const localRecords = useMemo(() => loadLocalProfileRecords(userId), [userId]);
  const decifrHistory = useDecifrHistory(userId, localDateString(), { enabled: ready });

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.all([refreshPlayerProgress(userId), refreshEntitlement()])
      .then(([records]) => {
        if (active) setAccountProgress({ userId, records });
      })
      .catch((error) => console.error("Player stats refresh failed", error));
    return () => { active = false; };
  }, [refreshEntitlement, userId]);

  useEffect(() => {
    let active = true;
    try {
      void createAnagramRepository().getFirstReleaseDate().then((date) => {
        if (date && active) { createAnagramStorage().setFirstReleaseDate(date); setAnagramFirstRelease(date); }
      }).catch(() => undefined);
    } catch { /* Keep cached release metadata while offline or unconfigured. */ }
    return () => { active = false; };
  }, []);

  const isPro = !!user && entitlement?.isPro === true;
  const records = accountProgress && accountProgress.userId === userId ? accountProgress.records : localRecords;
  const rating = useMemo(() => buildPlayerProfileRating({ ...records, decifr: decifrHistory }, isPro),
    [isPro, records, anagramFirstRelease, decifrHistory]);

  if (!ready) {
    return <main className="player-page player-page--loading">Loading your stats…</main>;
  }

  return (
    <main className="player-page player-stats">
      <header className="home-dashboard__header player-page__header">
        <GameMenu />
        <h1 className="player-page__title" id="player-stats-title">Stats</h1>
      </header>
      <section aria-labelledby="player-stats-title" className="player-page__content">
        <div className="player-stats__layout">
          <div className="player-stats__column player-stats__column--daily">
            <ProfileDailyProgress userId={userId} />
            <button className="player-page__button" onClick={() => setShowsDailyIntervlsGuide(true)} ref={dailyIntervlsGuideButton} type="button">Daily Intervls guide</button>
          </div>
          <div className="player-stats__column player-stats__column--summary">
            <section className="player-page__card player-stats__summary" aria-label="Player summary">
              <RatingHero fraction={rating.fraction} maxPoints={rating.maxPoints} tier={rating.tier} totalPoints={rating.totalPoints} />
              <RollingWindowExplanation />
              <ScoringDetailsContent />
            </section>
          </div>

          <div className="player-stats__column player-stats__column--breakdown">
            <section className="player-stats__breakdown" aria-labelledby="rating-breakdown-title">
              <h2 id="rating-breakdown-title">LAST 14 DAYS</h2>
              <div className="player-stats__table-scroll">
                <div className={`player-stats__table${isPro ? " has-weekly" : ""}`}>
                  <div className="player-stats__table-heading"><span>Date</span><span>Decifr</span><span>Quick</span>{isPro ? <span>Weekly</span> : null}<span>Backword</span><span>Midword</span><span>Anagram</span><span>Total</span></div>
                  {rating.days.map((day, index) => (
                    <div className="player-stats__table-row" key={day.date}>
                      <span>{formatProfileDate(day.date)}{index === 0 ? <small>TODAY</small> : null}</span>
                      {day.decifr === null ? <span className="player-stats__empty-score">—</span> : <ScoreChip score={day.decifr} />}
                      <ScoreChip score={day.dailyCrossword} />
                      {isPro ? day.weeklyCrossword === null ? <span className="player-stats__empty-score">—</span> : <ScoreChip score={day.weeklyCrossword} /> : null}
                      <ScoreChip score={day.backword} />
                      {day.date >= midwordLaunchDate ? <ScoreChip score={day.midword} /> : <span className="player-stats__empty-score">—</span>}
                      <ScoreChip score={day.anagram} />
                      <strong className={day.total === 0 ? "is-zero" : ""}>{day.total}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      </section>
      <Footer />
      {showsDailyIntervlsGuide ? <DailyIntervlsGuide isPro={isPro} onClose={() => {
        setShowsDailyIntervlsGuide(false);
        dailyIntervlsGuideButton.current?.focus();
      }} /> : null}
    </main>
  );
}

function RatingHero({ fraction, maxPoints, tier, totalPoints }: { fraction: number; maxPoints: number; tier: string; totalPoints: number }) {
  const percentage = Math.max(0, Math.min(100, fraction * 100));
  return (
    <section className={`player-stats__rating is-${tier.toLowerCase()}`} aria-label="Overall rating">
      <div className="player-stats__tier"><strong>{tier.toUpperCase()}</strong><span>{totalPoints} / {maxPoints} pts</span></div>
      <div className="player-stats__rating-track">
        <span className="player-stats__rating-fill" style={{ clipPath: `inset(0 ${100 - Math.max(1, percentage)}% 0 0)` }} />
        {tierThresholds.slice(1).map(([level, threshold]) => <span aria-hidden="true" className="player-stats__threshold" key={level} style={{ left: `${threshold * 100}%` }} />)}
        <span aria-hidden="true" className="player-stats__rating-marker" style={{ left: `${percentage}%` }} />
      </div>
      <div className="player-stats__tier-scale">{tierThresholds.map(([level]) => <span className={level === tier ? "is-current" : ""} key={level}>{level}</span>)}</div>
    </section>
  );
}

function ScoringDetailsContent() {
  return <div className="player-stats__scoring-details">
    <ScoringRule rows={[["Win in 1 or 2 guesses", "5 pts"], ["Win in 3 guesses", "4 pts"], ["Win in 4 guesses", "3 pts"], ["Win in 5 guesses", "2 pts"], ["Win in 6 guesses", "1 pt"], ["Loss or missed", "0 pts"]]} title="Decifr" />
    <ScoringRule rows={[["100% complete", "5 pts"], ["75–99% complete", "4 pts"], ["50–74% complete", "3 pts"], ["25–49% complete", "2 pts"], ["1–24% complete", "1 pt"], ["Missed", "0 pts"]]} title="Quick & Weekly Crossword" />
    <p>− 1 point deducted for every 3 hints used</p>
    <ScoringRule rows={[["Win in 1 guess", "5 pts"], ["Win in 2 guesses", "4 pts"], ["Win in 3 guesses", "3 pts"], ["Win in 4 guesses", "2 pts"], ["Win in 5 guesses", "1 pt"], ["Loss or missed", "0 pts"]]} title="Backword" />
    <ScoringRule rows={[["Under 30 seconds", "5 pts"], ["Under 60 seconds", "4 pts"], ["Under 120 seconds", "3 pts"], ["Under 180 seconds", "2 pts"], ["180 seconds or more", "1 pt"], ["Give up or missed", "0 pts"]]} title="Anagram & Midword" />
  </div>;
}

function RollingWindowExplanation() {
  return <div className="player-stats__rolling-window">
    <strong>Rolling 14-day window</strong>
    <p>Your rating reflects only the last 14 days. Skip a day and it scores 0, so play every day to keep your rating up.</p>
  </div>;
}

function ScoringRule({ rows, title }: { rows: [string, string][]; title: string }) {
  return <div className="player-stats__rule"><strong>{title}</strong>{rows.map(([label, score]) => <span key={label}><span>{label}</span><b className={score === "0 pts" ? "is-zero" : undefined}>{score}</b></span>)}</div>;
}

function ScoreChip({ score }: { score: number }) {
  return <strong className={`bw-score-chip${score === 5 ? " is-perfect" : score === 0 ? " is-zero" : ""}`}>{score}</strong>;
}
