import { StatsSheetActions } from "../../components/StatsSheetActions";
import { GameConfirmationDialog } from "../../components/GameConfirmationDialog";
import { GameGiveUpDialog } from "../../components/GameGiveUpDialog";
import { useEffect, useRef } from "react";
import { localDateString } from "../backword/date";
import type { PuzzleShareResult } from "../share/puzzleResult";
import { PuzzleResultShare } from "../share/PuzzleResultShare";
import { answerText, availableTileIDs, elapsedSeconds, lockedCellIndices, nextHintCellIndex, type AnagramProgress, type AnagramPuzzle } from "./engine";
import { AnagramCompletion, anagramCompletionTitle } from "./AnagramCompletion";
import { AnagramInstructions } from "./AnagramInstructions";

type Stats = { solved: number; played: number; streak: number; bestStreak: number; rollingScore: number };

function duration(seconds: number) {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function countdownDuration(seconds: number) {
  return `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function historyDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(new Date(year, month - 1, day, 12));
}

export function AnagramBoard({ puzzle, progress, now, onPlace, onUndo, onRestart, onShuffle, onHint, onResetReview, shareResult }: {
  puzzle: AnagramPuzzle; progress: AnagramProgress; now: Date;
  onPlace: (tile: number) => void; onUndo: () => void; onRestart: () => void;
  onShuffle: () => void; onHint: () => void;
  onResetReview?: () => void;
  shareResult?: PuzzleShareResult | null;
}) {
  const ended = progress.outcome !== null;
  const available = new Set(progress.outcome === "gave_up" ? [] : availableTileIDs(progress));
  const letters = [...puzzle.initialScramble];
  const answer = answerText(progress, puzzle);
  return <section aria-label="Anagram board" className="anagram-board">
    <div className="anagram-gameplay-content">
      <div className="anagram-timer">
        <span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" /><path d="M12 13V8m-3-5h6M7 6 5.5 4.5" /></svg><strong>{duration(elapsedSeconds(progress, now))}</strong></span>
        {progress.penaltySeconds > 0 ? <span className="anagram-penalty">+{duration(progress.penaltySeconds)} hint penalty</span> : null}
      </div>
      <div className="anagram-answer-block">
        <p>{progress.outcome === "solved" ? "You got it, the answer was..." : progress.outcome === "gave_up" ? "You gave up, the answer was..." : "YOUR ANSWER"}</p>
        <div aria-label="Answer cells" className={`anagram-answer anagram-answer--${puzzle.answer.length}${progress.outcome === "gave_up" ? " is-gave-up" : ""}`}>
          {Array.from({ length: puzzle.answer.length }, (_, index) => {
            const tile = progress.placedTileIDs[index];
            const letter = progress.outcome === "gave_up" ? puzzle.answer[index] : tile === null ? "" : letters[tile];
            const locked = progress.outcome !== "gave_up" && lockedCellIndices(progress).includes(index);
            return <span aria-label={`Cell ${index + 1}: ${letter || "empty"}${locked ? ", locked hint" : ""}`} className={`anagram-cell${letter ? " is-filled" : ""}${locked ? " is-locked" : ""}`} key={index}>{letter}</span>;
          })}
        </div>
      </div>
      {answer && !ended && ![puzzle.answer, ...puzzle.acceptedAnswers].includes(answer) ? <p aria-live="polite" className="anagram-note">Not quite. Undo a letter or restart and try again.</p> : null}
      {onResetReview && ended ? <button className="anagram-review-reset" onClick={onResetReview} type="button">Reset review puzzle</button> : null}
    </div>
    <div className="anagram-gameplay-dock">
      {ended && shareResult ? <PuzzleResultShare compact result={shareResult} showPreview={false} /> : null}
      <div aria-label="Scrambled letter tray" className="anagram-tray">
        <div aria-label="Tray row 1" className="anagram-letter-row">
          {progress.trayOrder.map((tile, position) => available.has(tile)
            ? <button aria-label={`Letter ${letters[tile]}, tray position ${position + 1}`} className="anagram-tile" disabled={ended} key={tile} onClick={() => onPlace(tile)} type="button">{letters[tile]}</button>
            : <span aria-hidden="true" className="anagram-tile anagram-tile--empty" key={tile} />)}
        </div>
      </div>
      <div className="anagram-controls">
        <button disabled={ended || !progress.placementHistory.length} onClick={onUndo} type="button">Undo</button>
        <button disabled={ended || !progress.placementHistory.length} onClick={onRestart} type="button">Restart</button>
        <button disabled={nextHintCellIndex(progress, puzzle) === undefined} onClick={onHint} type="button">Hint</button>
      </div>
      <div className="anagram-secondary-controls"><button disabled={ended || available.size < 2} onClick={onShuffle} type="button">Shuffle</button></div>
    </div>
  </section>;
}

export function AnagramDialog({ kind, onClose, onConfirmHint, onConfirmGiveUp, progress, puzzle, shareResult, stats, history, now, dailyReleaseDate }: {
  kind: "instructions" | "hint" | "giveUp" | "stats" | "result";
  onClose: () => void; onConfirmHint: () => void; onConfirmGiveUp: () => void;
  progress: AnagramProgress | null; puzzle: AnagramPuzzle | null;
  shareResult: PuzzleShareResult | null; stats: Stats & { averageSeconds: number | null };
  history: AnagramProgress[]; now: Date;
  dailyReleaseDate?: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (kind === "giveUp" || kind === "hint") return;
    closeRef.current?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [kind, onClose]);
  if (kind === "giveUp") return <GameGiveUpDialog game="anagram" onClose={onClose} onConfirm={onConfirmGiveUp} />;
  if (kind === "hint") {
    const hintPosition = puzzle && progress ? nextHintCellIndex(progress, puzzle) : undefined;
    const hintNarrowsAnswers = puzzle && progress && hintPosition !== undefined && puzzle.acceptedAnswers.some((answer) =>
      lockedCellIndices(progress).every((index) => answer[index] === puzzle.answer[index])
      && answer[hintPosition] !== puzzle.answer[hintPosition]);
    const description = "One correct letter will lock in place. A 30 second scoring penalty applies."
      + (hintNarrowsAnswers ? " The locked letter may rule out some other answers." : "");
    return <GameConfirmationDialog ariaLabel="Reveal a letter" description={description} game="anagram" kind="hint" onClose={onClose} onConfirm={onConfirmHint} />;
  }
  const historyByDate = new Map(history.map((record) => [record.date, record]));
  const releaseDays = Array.from({ length: 14 }, (_, offset) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    day.setDate(day.getDate() - offset);
    return localDateString(day);
  });
  const nextRelease = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const countdown = countdownDuration(Math.max(0, Math.ceil((nextRelease.getTime() - now.getTime()) / 1000)));
  const historyTable = <section className="anagram-history"><h3>LAST 14 DAYS</h3><div className="anagram-history__table"><div className="anagram-history__row anagram-history__heading"><span>Date</span><span>Score</span><span>Time</span></div>
    {releaseDays.map((date) => {
      const record = historyByDate.get(date);
      const isToday = date === localDateString(now);
      const completedOnRelease = record?.completedAt
        ? localDateString(new Date(record.completedAt)) === date
        : false;
      const result = record?.outcome === "solved"
        ? duration(record.elapsedSecondsAtCompletion ?? 0)
        : "–";
      const outcome = record?.outcome === "solved"
        ? "SOLVED"
        : record?.outcome === "gave_up" && completedOnRelease
          ? "GAVE UP"
          : null;
      const score = record?.releaseDateScore ?? 0;
      return <div className="anagram-history__row" key={date}>
        <span className="anagram-history__date"><time dateTime={date}>{historyDate(date)}</time>{isToday ? <small>TODAY</small> : null}{outcome ? <small>{outcome}</small> : null}</span>
        <strong className={`anagram-score-chip${score > 0 ? " is-earned" : ""}`}>{score}</strong>
        <span className={record?.outcome === "solved" ? "is-solved" : ""}>{result}</span>
      </div>;
    })}
  </div></section>;
  const ratingPercentage = Math.max(0, Math.min(100, (stats.rollingScore / 70) * 100));
  const ratingBar = <section aria-label={`${stats.rollingScore} of 70 Anagram points`} className="anagram-rating-section">
    <div className="anagram-rating"><span className="anagram-rating__fill" style={{ width: `${ratingPercentage}%` }} /><span aria-hidden="true" className="anagram-rating__marker" style={{ left: `${ratingPercentage}%` }} /></div>
    <strong>{stats.rollingScore}/70</strong>
  </section>;
  const statsSummary = <section aria-label="Anagram statistics summary" className="anagram-stats">
    <div className="anagram-stats__primary"><span><strong>{stats.streak}</strong><small>Current<br />Streak</small></span><span><strong>{stats.solved}</strong><small>Total<br />Solved</small></span><span><strong>{stats.bestStreak}</strong><small>Best<br />Streak</small></span></div>
    <span className="anagram-stats__average"><strong>{stats.averageSeconds === null ? "–" : duration(stats.averageSeconds)}</strong><small>Avg Time</small></span>
  </section>;
  return <div className="anagram-dialog-backdrop anagram-dialog-backdrop--stats" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section aria-label={kind === "result" && progress && puzzle ? anagramCompletionTitle(progress, puzzle) : kind === "stats" ? "Anagram stats" : kind === "instructions" ? "How to Play" : "Give up"} aria-modal="true" className={`anagram-dialog${kind === "stats" ? " anagram-dialog--stats" : kind === "instructions" ? " anagram-dialog--instructions" : " anagram-dialog--completion"}`} role="dialog">
      {kind === "instructions" ? <button aria-label="Close How to Play" className="anagram-dialog-close" onClick={onClose} ref={closeRef} type="button">×</button> : null}
      {kind === "instructions" ? <><header className="anagram-instructions-header"><h2>How to Play</h2></header><div className="anagram-instructions-scroll"><AnagramInstructions /></div></> : null}
      {kind === "stats" ? <><header className="anagram-stats-header"><h2>Anagram Stats</h2></header><div className="anagram-stats-scroll stats-sheet-scroll">{ratingBar}{statsSummary}{historyTable}</div><StatsSheetActions onClose={onClose} showHome={false} /></> : null}
      {kind === "result" && progress && puzzle ? <AnagramCompletion countdown={countdown} dailyReleaseDate={dailyReleaseDate} historyTable={historyTable} onClose={onClose} progress={progress} puzzle={puzzle} ratingBar={ratingBar} shareResult={shareResult} statsSummary={statsSummary} /> : null}
    </section>
  </div>;
}
