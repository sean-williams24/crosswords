import { StatsSheetActions } from "../../components/StatsSheetActions";
import { GameCompletionControls } from "../../components/GameCompletionControls";
import { countdownText, secondsUntilNextLocalMidnight } from "../backword/date";
import type { PuzzleShareResult } from "../share/puzzleResult";
import { completionTitle, formatTime, type MidwordProgress, type MidwordPuzzle, type MidwordStats } from "./engine";
import { MidwordLetterRow } from "./MidwordLetterRow";
import { MidwordRatingBar, MidwordStatistics } from "./MidwordStatistics";

export function MidwordCompletion({ puzzle, progress, stats, shareResult, now, onClose, dailyReleaseDate }: {
  puzzle: MidwordPuzzle; progress: MidwordProgress; stats: MidwordStats;
  shareResult: PuzzleShareResult | null; now: Date; onClose: () => void;
  dailyReleaseDate?: string;
}) {
  const won = progress.outcome === "won";

  return <>
    <div className="midword-dialog-scroll midword-completion-scroll stats-sheet-scroll">
      <header className="midword-completion-header">
        <h2>{completionTitle(progress)}</h2>
        <strong>PUZZLE #{puzzle.puzzleNumber}</strong>
        <p>{won ? progress.elapsedSecondsAtCompletion == null ? "Solved" : `In ${formatTime(progress.elapsedSecondsAtCompletion)}` : "The answer was…"}</p>
      </header>
      <div className={`midword-completion-answer${won ? " is-celebrating" : ""}`}>
        <MidwordLetterRow correct={won} failed={progress.outcome === "failed"} label={puzzle.answer} word={puzzle.answer} />
        <p>{puzzle.firstWord + puzzle.answer} · {puzzle.answer + puzzle.secondWord}</p>
      </div>
      <GameCompletionControls dailyReleaseDate={dailyReleaseDate} game="midword" onClose={onClose} result={shareResult}>
        <div className="midword-countdown">
          <span>NEXT MIDWORD IN</span>
          <strong>{countdownText(secondsUntilNextLocalMidnight(now))}</strong>
        </div>
      </GameCompletionControls>
      <div className="midword-completion-details">
        <MidwordRatingBar score={stats.rollingScore} />
        <section aria-label="Midword completion statistics" className="midword-summary">
          <div><strong>{formatTime(progress.elapsedSecondsAtCompletion)}</strong><small>Time</small></div>
          <div><strong>{progress.releaseDateScore}/5</strong><small>Points</small></div>
        </section>
        <div className="midword-completion-statistics"><MidwordStatistics stats={stats} /></div>
      </div>
    </div>
    <StatsSheetActions onClose={onClose} autoFocusHome />
  </>;
}
