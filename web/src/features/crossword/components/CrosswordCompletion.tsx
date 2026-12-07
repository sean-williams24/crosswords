import { StatsSheetActions } from "../../../components/StatsSheetActions";
import { GameCompletionControls } from "../../../components/GameCompletionControls";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { BackwordModal } from "../../backword/components/BackwordModal";
import {
  countdownText,
  secondsUntilNextLocalMidnight,
  secondsUntilNextLocalSunday,
  weeklyCountdownText
} from "../../backword/date";
import { completedInReleaseWindow, crosswordElapsedSeconds, formatDuration } from "../engine";
import type { WeeklyCrosswordStats } from "../engine";
import type { CrosswordKind, CrosswordProgress, CrosswordPuzzle, CrosswordStats } from "../types";
import { CrosswordRating } from "./CrosswordStats";
import { CrosswordStatsHistory } from "./CrosswordStatsHistory";
import type { PlayerProfileRating } from "../../profile/profileRating";
import { buildCrosswordShareResult } from "../../share/puzzleResult";

type CrosswordCompletionProps = {
  onClose: () => void;
  progress: CrosswordProgress;
  puzzle: CrosswordPuzzle;
  stats: CrosswordStats | WeeklyCrosswordStats;
  kind?: CrosswordKind;
  rating: PlayerProfileRating;
  dailyReleaseDate?: string;
};

export function CrosswordCompletion({ onClose, progress, puzzle, stats, kind = "daily", rating, dailyReleaseDate }: CrosswordCompletionProps) {
  const weekly = kind === "weekly";
  const [seconds, setSeconds] = useState(() => weekly ? secondsUntilNextLocalSunday() : secondsUntilNextLocalMidnight());
  const onTime = completedInReleaseWindow(kind, progress.date, progress.completedAt);
  const gaveUp = Boolean(progress.gaveUpAt);
  const title = gaveUp ? "Gave up" : onTime ? "Solved!" : "Finished";
  const solveTime = crosswordElapsedSeconds(progress);
  const score = onTime || gaveUp ? progress.releaseDateScore : 0;
  const shareResult = buildCrosswordShareResult({ progress, puzzle, stats, kind, rating });
  const gridStep = 40;
  const revealDelay = (puzzle.size - 1) * 2 * gridStep + 350;

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(weekly ? secondsUntilNextLocalSunday() : secondsUntilNextLocalMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, [weekly]);

  return (
    <BackwordModal className="bw-completion-modal cw-completion-modal" onClose={onClose} showCloseButton={false} title={title}>
      <div className="bw-modal-scroll bw-completion-scroll stats-sheet-scroll" style={{ "--cw-reveal-delay": `${revealDelay}ms` } as CSSProperties}>
        <h2 className={gaveUp ? "is-failed" : onTime ? "" : "is-finished"}>{title}</h2>
        <p className="bw-completion-summary">PUZZLE #{puzzle.puzzleNumber}</p>
        <div aria-label="Completed crossword grid" className={`cw-completion-grid ${weekly ? "cw-completion-grid--weekly" : ""}${gaveUp ? " is-gave-up" : ""}`} style={{ "--cw-grid-size": puzzle.size } as CSSProperties}>
          {puzzle.cells.flatMap((row, rowIndex) => row.map((cell, colIndex) => cell.letter === null
            ? <span className="is-black" key={`${rowIndex}:${colIndex}`} />
            : <span key={`${rowIndex}:${colIndex}`} style={{ animationDelay: `${(rowIndex + colIndex) * gridStep}ms` }}>{cell.letter}</span>
          ))}
        </div>
        <GameCompletionControls dailyReleaseDate={weekly ? undefined : dailyReleaseDate} game="crossword" onClose={onClose} result={shareResult}>
          <div className="bw-countdown"><span>NEXT {weekly ? "WEEKLY" : "QUICK"} CROSSWORD IN</span><strong>{weekly ? weeklyCountdownText(seconds) : countdownText(seconds)}</strong></div>
        </GameCompletionControls>
        <div className="cw-completion-details">
          <CrosswordRating kind={kind} score={stats.rollingScore} />
          <section aria-label="Crossword completion statistics" className="cw-completion-summary-card">
            <div><strong>{stats.currentStreak}</strong><span>STREAK</span></div>
            <div><strong>{progress.hintsUsed}</strong><span>HINTS</span></div>
            <div><strong>{score}/5</strong><span>SCORE</span></div>
            <div><strong>{formatDuration(solveTime)}</strong><span>TIME</span></div>
          </section>
          {!onTime && !gaveUp ? <p className="cw-completion-message">
            {weekly ? "Complete the puzzle during its release week to earn maximum points." : "Complete the puzzle on its release date to earn maximum points."}
          </p> : null}
          {"history" in stats && !weekly ? <CrosswordStatsHistory rows={stats.history} /> : null}
        </div>
      </div>
      <StatsSheetActions onClose={onClose} />
    </BackwordModal>
  );
}
