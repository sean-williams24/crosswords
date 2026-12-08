import { useEffect, useState } from "react";
import { StatsSheetActions } from "../../components/StatsSheetActions";
import { BackwordModal } from "../backword/components/BackwordModal";
import { StatsContent } from "../backword/components/BackwordStats";
import type { BackwordStats as GuessGameStats } from "../backword/types";
import { countdownText, localDateString, secondsUntilNextLocalMidnight } from "../backword/date";
import { DailyCompletionNavigation } from "../home/DailyCompletionNavigation";
import { GuessBoard } from "./GuessBoard";
import { attemptLimit, decifrPoints, roundAnswer, type Round } from "./round";

export function SixLetterCompletion({ round, onClose, onNextPuzzle, stats, dailyReleaseDate }: {
  round: Round;
  onClose: () => void;
  onNextPuzzle?: () => void;
  stats?: GuessGameStats;
  dailyReleaseDate?: string;
}) {
  const won = round.status === "won";
  const title = won ? "Solved!" : "Not this time";
  const answer = roundAnswer(round);
  const guesses = round.guesses.length;

  return (
    <BackwordModal className="bw-completion-modal six-letter-completion" onClose={onClose} showCloseButton={false} title={title}>
      <div className="bw-modal-scroll bw-completion-scroll stats-sheet-scroll">
        <h2 className={won ? undefined : "is-failed"}>{title}</h2>
        <p className="bw-completion-summary">{won ? `In ${guesses} ${guesses === 1 ? "guess" : "guesses"}` : "The answer was…"}</p>
        <div aria-label={`Answer: ${answer}`} className="six-letter-row six-letter-completion-answer" role="group">
          {[...answer].map((letter, index) => (
            <span aria-hidden="true" className="bw-letter-cell six-letter-cell" data-feedback={won ? "rightPlace" : undefined} key={index}>
              {letter}
            </span>
          ))}
        </div>
        {!onNextPuzzle ? <p className="bw-completion-summary">{won ? decifrPoints(guesses) : 0} / 5 points</p> : null}

        {onNextPuzzle ? (
          <button className="bw-submit six-letter-next-puzzle" onClick={onNextPuzzle} type="button">Next puzzle</button>
        ) : <div className="game-completion-controls">
          {dailyReleaseDate === localDateString() ? <DailyCompletionNavigation date={dailyReleaseDate} game="decifr" onClose={onClose} /> : null}
          <NextDecifrCountdown />
        </div>}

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
