import { exactMatchIndices, unrevealedIndices } from "../engine";
import { BackwordLetterRow } from "./BackwordBoard";
import { BackwordGuessCounter } from "./BackwordGuessCounter";

const answer = "BUNDLE";
const hidden = unrevealedIndices(exactMatchIndices("BANTER", answer));
const draft = hidden.map((index) => answer[index]).join("");
const noReveals = new Set<number>();

export function BackwordHomePreview() {
  return (
    <div aria-hidden="true" className="home-game-preview home-game-preview--backword">
      <div className="backword-home-preview__content">
        <p className="bw-clue"><span>Clue:</span> PACKAGE</p>
        <BackwordGuessCounter guessCount={1} outcome="inProgress" />
        <BackwordLetterRow
          answer={answer}
          bonus={noReveals}
          hidden={hidden}
          input={draft}
          inputError={false}
          newlyRevealed={noReveals}
          outcome="inProgress"
        />
      </div>
    </div>
  );
}
