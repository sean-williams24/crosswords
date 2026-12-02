import { exactMatchIndices } from "../engine";
import type { BackwordOutcome } from "../types";

export function BackwordLetterCell({ letter, isCorrect, isBonus, isNew, isCursor, outcome }: {
  letter?: string;
  isCorrect?: boolean;
  isBonus?: boolean;
  isNew?: boolean;
  isCursor?: boolean;
  outcome?: BackwordOutcome;
}) {
  const classes = [
    "bw-letter-cell",
    letter ? "has-letter" : "is-empty",
    isCorrect ? "is-correct" : "",
    isBonus ? "is-bonus" : "",
    isNew ? "is-new" : "",
    isCursor ? "is-cursor" : "",
    outcome === "won" ? "is-won" : "",
    outcome === "failed" ? "is-failed" : ""
  ].filter(Boolean).join(" ");
  return (
    <span className={classes} role={isBonus ? "img" : undefined} aria-label={isBonus ? `${letter}, free letter` : undefined}>
      {letter ?? "_"}
    </span>
  );
}

export function BackwordLetterRow({ answer, input, inputError, outcome, hidden, bonus, newlyRevealed }: {
  answer: string;
  input: string;
  inputError: boolean;
  outcome: BackwordOutcome;
  hidden: number[];
  bonus: Set<number>;
  newlyRevealed: Set<number>;
}) {
  return (
    <div className={`bw-letter-row ${inputError ? "is-shaking" : ""}`}>
      {Array.from(answer.toUpperCase()).map((answerLetter, index) => {
        const inputIndex = hidden.indexOf(index);
        const isInput = outcome === "inProgress" && inputIndex !== -1;
        const isBonus = outcome === "inProgress" && bonus.has(index);
        return (
          <BackwordLetterCell
            isBonus={isBonus}
            isCorrect={outcome === "inProgress" && !isInput && !isBonus}
            isCursor={isInput && inputIndex === input.length}
            isNew={newlyRevealed.has(index)}
            key={index}
            letter={isInput ? input[inputIndex] : answerLetter}
            outcome={outcome}
          />
        );
      })}
    </div>
  );
}

export function BackwordGuessHistory({ guesses, answer, won }: { guesses: string[]; answer: string; won: boolean }) {
  const misses = won ? guesses.slice(0, -1) : guesses;
  if (!misses.length) return null;

  return (
    <section aria-label="Previous guesses" className="bw-guess-history">
      {[...misses].reverse().map((guess, index) => {
        const matches = exactMatchIndices(guess, answer);
        return (
          <div aria-label={guess.toUpperCase()} className="bw-guess-row" key={misses.length - index - 1}>
            {Array.from(guess.toUpperCase()).map((letter, position) => (
              <span className={matches.has(position) ? "is-correct" : ""} key={position}>{letter}</span>
            ))}
          </div>
        );
      })}
    </section>
  );
}
