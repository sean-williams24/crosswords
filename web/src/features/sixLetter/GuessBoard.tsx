import { attemptLimit, wordLength, type Guess, type LetterFeedback } from "./round";

export const feedbackLabels: Record<LetterFeedback, string> = {
  rightPlace: "Right place",
  elsewhere: "Elsewhere",
  noMatch: "No remaining match"
};

const winLetterStaggerMs = 110;
const winLetterDurationMs = 360;
export const winRevealDurationMs = (wordLength - 1) * winLetterStaggerMs + winLetterDurationMs;

export function GuessBoard({ guesses, draft, celebrating = false, showUnusedRows = false, guessListLabel = "Submitted guesses" }: {
  guesses: readonly Guess[];
  draft: string | null;
  celebrating?: boolean;
  showUnusedRows?: boolean;
  guessListLabel?: string;
}) {
  const unusedRowCount = showUnusedRows ? attemptLimit - guesses.length - (draft === null ? 0 : 1) : 0;
  return (
    <div className="six-letter-board">
      {guesses.length > 0 ? (
        <ol aria-label={guessListLabel} className="six-letter-guesses" role="list">
          {guesses.map(({ word, feedback }, guessIndex) => {
            const winningRow = celebrating && guessIndex === guesses.length - 1;
            return (
              <li key={word} className={`six-letter-row${winningRow ? " six-letter-row--win" : ""}`}>
                {feedback.map((status, index) => (
                  <span className="bw-letter-cell six-letter-cell" data-feedback={status} key={index}
                    style={winningRow ? { animationDelay: `${index * winLetterStaggerMs}ms`, animationDuration: `${winLetterDurationMs}ms` } : undefined}>
                    <span aria-hidden="true">{word[index]}</span>
                    <span className="sr-only">{word[index]}, {feedbackLabels[status]}</span>
                  </span>
                ))}
              </li>
            );
          })}
        </ol>
      ) : null}

      {draft !== null ? (
        <div
          aria-label={draft ? `Current guess, ${[...draft].join(" ")}` : "Current guess, empty"}
          className={`six-letter-row six-letter-draft${guesses.length ? " six-letter-draft--reveal" : ""}`}
          key={guesses.length}
          role="group"
        >
          {Array.from({ length: wordLength }, (_, index) => (
            <span
              aria-hidden="true"
              className="bw-letter-cell six-letter-cell"
              data-active={index === draft.length}
              key={index}
              style={guesses.length ? { animationDelay: `${index * 40}ms` } : undefined}
            >
              {draft[index]}
            </span>
          ))}
        </div>
      ) : null}

      {Array.from({ length: unusedRowCount }, (_, row) => (
        <div aria-hidden="true" className="six-letter-row six-letter-row--unused" key={`unused-${row}`}>
          {Array.from({ length: wordLength }, (_, column) => (
            <span className="bw-letter-cell six-letter-cell" key={column} />
          ))}
        </div>
      ))}
    </div>
  );
}
