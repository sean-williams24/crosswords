import { StatsSheetActions } from "../../../components/StatsSheetActions";
import { GameCompletionControls } from "../../../components/GameCompletionControls";
import { useEffect, useMemo, useState } from "react";
import { countdownText, secondsUntilNextLocalMidnight } from "../date";
import { isCompletedOnReleaseDate } from "../date";
import type { BackwordProgress, BackwordStats, BackwordWord } from "../types";
import type { PlayerProfileRating } from "../../profile/profileRating";
import { buildBackwordShareResult } from "../../share/puzzleResult";
import { BackwordModal } from "./BackwordModal";
import { StatsContent } from "./BackwordStats";

type BackwordCompletionProps = {
  progress: BackwordProgress;
  stats: BackwordStats;
  word: BackwordWord;
  rating: PlayerProfileRating;
  onClose: () => void;
  dailyReleaseDate?: string;
};

export function BackwordCompletion({
  progress,
  stats,
  word,
  rating,
  onClose,
  dailyReleaseDate
}: BackwordCompletionProps) {
  const [seconds, setSeconds] = useState(() => secondsUntilNextLocalMidnight());
  const failed = progress.outcome === "failed";
  const gaveUp = failed && progress.guesses.length < 5;
  const onTime = isCompletedOnReleaseDate(progress.date, progress.completedAt);
  const title = gaveUp ? "Gave up" : failed ? "Not this time" : onTime ? "Solved!" : "Finished";
  const summary = failed
    ? "The answer was..."
    : `... in ${progress.guesses.length} ${progress.guesses.length === 1 ? "guess" : "guesses"}`;
  const letters = useMemo(() => Array.from(word.word), [word.word]);
  const shareResult = useMemo(
    () => buildBackwordShareResult({ progress, stats, word, rating }),
    [progress, rating, stats, word]
  );

  useEffect(() => {
    const timer = window.setInterval(
      () => setSeconds(secondsUntilNextLocalMidnight()),
      1000
    );
    return () => window.clearInterval(timer);
  }, []);

  return (
    <BackwordModal
      className="bw-completion-modal"
      onClose={onClose}
      showCloseButton={false}
      title={title}
    >
      <div className="bw-modal-scroll bw-completion-scroll stats-sheet-scroll">
        <h2 className={failed ? "is-failed" : onTime ? "" : "is-finished"}>{title}</h2>
        <p className="bw-completion-summary">{summary}</p>
        <div
          aria-label={`The answer was ${word.word}`}
          className={`bw-completion-word ${failed ? "is-failed" : ""}`}
        >
          {letters.map((letter, index) => (
            <span key={`${letter}-${index}`} style={{ animationDelay: `${(letters.length - index) * 90}ms` }}>
              {letter}
            </span>
          ))}
        </div>
        <GameCompletionControls dailyReleaseDate={dailyReleaseDate} game="backword" onClose={onClose} result={shareResult}>
          <div className="bw-countdown">
            <span>NEXT BACKWORD IN</span>
            <strong>{countdownText(seconds)}</strong>
          </div>
        </GameCompletionControls>

        {!failed && !onTime ? (
          <p className="bw-late-message">Complete Backword on its release date to earn points.</p>
        ) : null}

        <StatsContent
          highlightGuessCount={progress.outcome === "won" ? progress.guesses.length : undefined}
          stats={stats}
        />
      </div>
      <StatsSheetActions onClose={onClose} />
    </BackwordModal>
  );
}
