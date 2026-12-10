import { restoreRound, wordLength } from "./round";

const { guesses } = restoreRound("DECIFR", ["DIRECT", "DEICER", "DECIFR"]);
const fadedRowOpacities = [0.08, 0.16, 0.28];

export function DecifrHomePreview() {
  return (
    <div aria-hidden="true" className="home-game-preview home-game-preview--decifr">
      <div className="home-game-preview__board">
        {fadedRowOpacities.map((opacity) => (
          <div className="home-game-preview__row" key={opacity} style={{ opacity }}>
            {Array.from({ length: wordLength }, (_, index) => (
              <span className="home-game-preview__cell" key={index} />
            ))}
          </div>
        ))}
        {guesses.map(({ word, feedback }) => (
          <div className="home-game-preview__row" key={word}>
            {feedback.map((status, index) => (
              <span className="home-game-preview__cell" data-feedback={status} key={index}>
                {word[index]}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
