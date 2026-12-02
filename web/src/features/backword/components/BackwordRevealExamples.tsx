import { exactMatchIndices } from "../engine";
import { BackwordLetterCell } from "./BackwordBoard";

const answer = "BUNDLE";
const lockedIndices = exactMatchIndices("BANTER", answer);

export function BackwordRevealExamples({ kind }: { kind: "exactMatch" | "freeLetters" }) {
  if (kind === "exactMatch") {
    return (
      <div className="bw-reveal-example">
        <p>For example, if the answer is BUNDLE, a guess of BANTER reveals B and N.</p>
        <ExampleCells matches={lockedIndices} />
      </div>
    );
  }

  return (
    <div className="bw-reveal-examples">
      <p>For example, if after 3 guesses only 1 correct letter has been found:</p>
      <div className="bw-reveal-example">
        <p>Wrong guess 3 adds E for free</p>
        <ExampleCells matches={new Set([0])} bonuses={[5]} />
      </div>
      <div className="bw-reveal-example">
        <p>Wrong guess 4 adds L for free</p>
        <ExampleCells matches={new Set([0])} bonuses={[4, 5]} />
      </div>
    </div>
  );
}

function ExampleCells({ matches, bonuses = [] }: { matches: Set<number>; bonuses?: number[] }) {
  return (
    <div aria-hidden="true" className="bw-mini-cells">
      {Array.from(answer).map((letter, index) => {
        const isRevealed = matches.has(index);
        const isBonus = bonuses.includes(index);
        return (
          <BackwordLetterCell
            isBonus={isBonus}
            isRevealed={isRevealed}
            key={index}
            letter={isRevealed || isBonus ? letter : undefined}
          />
        );
      })}
    </div>
  );
}
