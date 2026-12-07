import { useEffect, useState } from "react";
import { StatsSheetActions } from "../../components/StatsSheetActions";
import { BackwordModal } from "../backword/components/BackwordModal";
import { countdownText, secondsUntilNextLocalMidnight } from "../backword/date";
import { GuessBoard } from "./GuessBoard";
import { roundAnswer, type Round } from "./round";

export function SixLetterCompletion({ round, onClose, onNextPuzzle }: {
  round: Round;
  onClose: () => void;
  onNextPuzzle?: () => void;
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

        {onNextPuzzle ? (
          <button className="bw-submit six-letter-next-puzzle" onClick={onNextPuzzle} type="button">Next puzzle</button>
        ) : <NextDeduceCountdown />}

        <section aria-label="Guess history" className="bw-stats-card six-letter-completion-history">
          <h3>Guess history</h3>
          <GuessBoard draft={null} guesses={round.guesses} />
        </section>
      </div>
      <StatsSheetActions autoFocusHome onClose={onClose} />
    </BackwordModal>
  );
}

function NextDeduceCountdown() {
  const [seconds, setSeconds] = useState(secondsUntilNextLocalMidnight);

  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(secondsUntilNextLocalMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="bw-countdown"><span>NEXT DEDUCE IN</span><strong>{countdownText(seconds)}</strong></div>;
}
