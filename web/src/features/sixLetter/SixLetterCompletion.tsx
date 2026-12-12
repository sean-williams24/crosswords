import { useEffect, useState } from "react";
import { GameCompletionControls } from "../../components/GameCompletionControls";
import { StatsSheetActions } from "../../components/StatsSheetActions";
import { BackwordModal } from "../backword/components/BackwordModal";
import { StatsContent } from "../backword/components/BackwordStats";
import type { BackwordStats as GuessGameStats } from "../backword/types";
import { countdownText, secondsUntilNextLocalMidnight } from "../backword/date";
import type { PuzzleShareResult } from "../share/puzzleResult";
import { GuessBoard } from "./GuessBoard";
import { attemptLimit, decifrPoints, roundAnswer, type Round } from "./round";
import { winTileAnimationStyle } from "./winReveal";

export function SixLetterCompletion({ round, onClose, onNextPuzzle, stats, dailyReleaseDate, issueNumber, shareResult }: {
  round: Round;
  onClose: () => void;
  onNextPuzzle?: () => void;
  stats?: GuessGameStats;
  dailyReleaseDate?: string;
  issueNumber?: number | null;
  shareResult?: PuzzleShareResult | null;
}) {
  const won = round.status === "won";
  const title = won ? "Solved!" : "Not this time";
  const answer = roundAnswer(round);
  const letters = [...answer];
  const guesses = round.guesses.length;

  return (
    <BackwordModal className="bw-completion-modal six-letter-completion" onClose={onClose} showCloseButton={false} title={title}>
      <div className="bw-modal-scroll bw-completion-scroll stats-sheet-scroll">
        <header className="six-letter-completion-header" data-outcome={round.status}>
          <h2>{title}</h2>
          {issueNumber != null ? <strong>PUZZLE #{issueNumber}</strong> : null}
          <p>{won ? `Solved in ${guesses} ${guesses === 1 ? "guess" : "guesses"}` : "The answer was…"}</p>
        </header>
        <div aria-label={`Answer: ${answer}`} className={`six-letter-row six-letter-completion-answer${won ? " six-letter-row--win" : ""}`}
          data-outcome={round.status} role="group">
          {letters.map((letter, index) => (
            <span aria-hidden="true" className="bw-letter-cell" key={index} style={won ? winTileAnimationStyle(index) : undefined}>
              {letter}
            </span>
          ))}
        </div>
        {!onNextPuzzle ? <p className="six-letter-completion-points">{won ? decifrPoints(guesses) : 0} / 5 points</p> : null}

        {onNextPuzzle ? (
          <button className="bw-submit six-letter-next-puzzle" onClick={onNextPuzzle} type="button">Next puzzle</button>
        ) : <GameCompletionControls dailyReleaseDate={dailyReleaseDate} game="decifr" onClose={onClose} result={shareResult ?? null}>
          <NextDecifrCountdown />
        </GameCompletionControls>}

        {stats ? <StatsContent gameName="Decifr" guessLimit={attemptLimit} highlightGuessCount={won ? guesses : undefined} stats={stats} /> : null}

        {onNextPuzzle ? (
          <section aria-label="Guess history" className="bw-stats-card six-letter-completion-history">
            <h3>Guess history</h3>
            <GuessBoard draft={null} guesses={round.guesses} />
          </section>
        ) : null}
      </div>
      <StatsSheetActions autoFocusHome onClose={onClose} />
    </BackwordModal>
  );
}

function NextDecifrCountdown() {
  const [seconds, setSeconds] = useState(secondsUntilNextLocalMidnight);

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(secondsUntilNextLocalMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="bw-countdown"><span>NEXT DECIFR IN</span><strong>{countdownText(seconds)}</strong></div>;
}
