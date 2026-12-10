import { MAX_GUESSES } from "../engine";
import type { BackwordOutcome } from "../types";

export function BackwordGuessCounter({ guessCount, outcome }: { guessCount: number; outcome: BackwordOutcome }) {
  return (
    <div aria-label={`${guessCount} of ${MAX_GUESSES} guesses used`} className="bw-guess-counter">
      {Array.from({ length: MAX_GUESSES }, (_, index) => (
        <span
          className={
            outcome === "failed"
              ? "is-failed"
              : index < guessCount
                ? outcome === "won" && index === guessCount - 1
                  ? "is-won"
                  : "is-used"
                : ""
          }
          key={index}
        />
      ))}
    </div>
  );
}
