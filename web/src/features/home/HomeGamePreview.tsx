import { BackwordHomePreview } from "../backword/components/BackwordHomePreview";
import { MidwordHomePreview } from "../midword/MidwordHomePreview";
import { DecifrHomePreview } from "../sixLetter/DecifrHomePreview";

const previews = {
  anagram: ["TAESR"],
  crossword: ["**.**", "****.", "**+**", ".****", "**.**"],
  weekly: ["**.***.", "*****.*", ".***.**", "..*+*..", "**.***.", "*.*****", ".***.**"]
} as const;

type HomeGamePreviewProps = {
  game: keyof typeof previews | "backword" | "decifr" | "midword";
};

export function HomeGamePreview({ game }: HomeGamePreviewProps) {
  if (game === "backword") return <BackwordHomePreview />;
  if (game === "decifr") return <DecifrHomePreview />;
  if (game === "midword") return <MidwordHomePreview />;

  const cells = previews[game].join("");

  return (
    <div aria-hidden="true" className={`home-game-preview home-game-preview--${game}`}>
      <div className="home-game-preview__board">
        {Array.from(cells, (cell, index) => (
          <span
            className="home-game-preview__cell"
            data-fill={cell === "+" ? "highlight" : cell === "*" ? "shaded" : undefined}
            key={index}
          >
            {/[A-Z]/.test(cell) ? cell : null}
          </span>
        ))}
      </div>
    </div>
  );
}
