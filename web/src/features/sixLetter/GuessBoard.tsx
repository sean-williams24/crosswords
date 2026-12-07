import { wordLength, type Guess, type LetterFeedback } from "./round";

export const feedbackLabels: Record<LetterFeedback, string> = {
  rightPlace: "Right place",
  elsewhere: "Elsewhere",
  noMatch: "No remaining match"
};

export function GuessBoard({ guesses, draft }: { guesses: readonly Guess[]; draft: string | null }) {
  return (
    <div className="six-letter-board">
      {guesses.length > 0 ? (
        <ol aria-label="Submitted guesses" className="six-letter-guesses" role="list">
          {guesses.map(({ word, feedback }) => (
            <li key={word} className="six-letter-row">
              {feedback.map((status, index) => (
                <span className="bw-letter-cell six-letter-cell" data-feedback={status} key={index}>
                  <span aria-hidden="true">{word[index]}</span>
                  <span className="sr-only">{word[index]}, {feedbackLabels[status]}</span>
                </span>
              ))}
            </li>
          ))}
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
    </div>
  );
}
