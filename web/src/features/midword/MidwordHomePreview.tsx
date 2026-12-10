import { MidwordLetterRow } from "./MidwordLetterRow";

export function MidwordHomePreview() {
  return (
    <div aria-hidden="true" className="home-game-preview home-game-preview--midword">
      <div className="midword-board">
        <p className="midword-prompt midword-prompt--first">FLASH</p>
        <MidwordLetterRow correct label="Middle word, LIGHT" word="LIGHT" />
        <p className="midword-prompt midword-prompt--second">HOUSE</p>
      </div>
    </div>
  );
}
