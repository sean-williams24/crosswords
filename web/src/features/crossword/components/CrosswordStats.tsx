import { StatsSheetActions } from "../../../components/StatsSheetActions";
import { BackwordModal } from "../../backword/components/BackwordModal";
import { formatDuration } from "../engine";
import type { WeeklyCrosswordStats } from "../engine";
import type { CrosswordKind, CrosswordStats as CrosswordStatsModel } from "../types";
import { CrosswordStatsHistory } from "./CrosswordStatsHistory";

type CrosswordStatsProps = {
  onClose: () => void;
  stats: CrosswordStatsModel | WeeklyCrosswordStats;
  kind?: CrosswordKind;
};

export function CrosswordStats({ onClose, stats, kind = "daily" }: CrosswordStatsProps) {
  return (
    <BackwordModal className="bw-stats-modal" onClose={onClose} showHeader showCloseButton={false} title={`${kind === "weekly" ? "Weekly" : "Quick"} Crossword Stats`}>
      <div className="bw-modal-scroll bw-stats-scroll stats-sheet-scroll">
        <CrosswordStatsContent stats={stats} kind={kind} />
      </div>
      <StatsSheetActions onClose={onClose} showHome={false} />
    </BackwordModal>
  );
}

function CrosswordStatsContent({ stats, kind = "daily" }: { stats: CrosswordStatsModel | WeeklyCrosswordStats; kind?: CrosswordKind }) {
  const weekly = kind === "weekly";
  const history = weekly ? (stats as WeeklyCrosswordStats).recentHistory : (stats as CrosswordStatsModel).history;
  const previousHistory = weekly ? (stats as WeeklyCrosswordStats).previousHistory : [];
  return (
    <>
      <CrosswordRating kind={kind} score={stats.rollingScore} />
      <section className="bw-stat-summary">
        <Stat label="Current Streak" value={stats.currentStreak} />
        <Stat label="Total Solved" value={stats.totalSolved} />
        <Stat label="Best Streak" value={stats.longestStreak} />
        <Stat label="Average Time" value={formatDuration(stats.averageSolveTimeSeconds)} />
      </section>
      <CrosswordStatsHistory rows={history} />
      {previousHistory.length ? <CrosswordStatsHistory rows={previousHistory} title="PREVIOUS GAMES" /> : null}
    </>
  );
}

export function CrosswordRating({ kind, score }: { kind: CrosswordKind; score: number }) {
  const maxPoints = kind === "weekly" ? 10 : 70;
  return (
    <section aria-label="14 day crossword score" className="bw-rating-section">
      <div className="bw-rating-track">
        <span className="bw-rating-fill" style={ratingFillStyle(score, maxPoints)} />
        <span aria-hidden="true" className="bw-rating-marker" style={ratingMarkerStyle(score, maxPoints)} />
        </div>
      <strong>{score}/{maxPoints}</strong>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div><strong>{value}</strong><span>{label}</span></div>;
}

function ratingFillStyle(score: number, maxPoints: number) {
  const percentage = Math.max(1, (score / maxPoints) * 100);
  return { clipPath: `inset(0 ${100 - percentage}% 0 0)` };
}

function ratingMarkerStyle(score: number, maxPoints: number) {
  return { left: `${Math.max(0, Math.min(100, (score / maxPoints) * 100))}%` };
}
