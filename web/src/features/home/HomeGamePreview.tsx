import { BackwordHomePreview } from "../backword/components/BackwordHomePreview";
import { MidwordHomePreview } from "../midword/MidwordHomePreview";
import { DecifrHomePreview } from "../sixLetter/DecifrHomePreview";

const previews = {
  anagram: ["GRAMANA"],
  crossword: ["**.**", "****.", "**+**", ".****", "**.**"],
  weekly: ["**.***.", "*****.*", ".***.**", "..*+*..", "**.***.", "*.*****", ".***.**"]
} as const;

function crosswordPreviewNumbers(rows: readonly string[]) {
  const isOpen = (row: number, column: number) => {
    const cell = rows[row]?.[column];
    return cell === "*" || cell === "+";
  };

  let clueNumber = 0;
  return rows.flatMap((row, rowIndex) => Array.from(row, (_, column) => {
    if (!isOpen(rowIndex, column)) return null;
    const startsAcross = !isOpen(rowIndex, column - 1) && isOpen(rowIndex, column + 1);
    const startsDown = !isOpen(rowIndex - 1, column) && isOpen(rowIndex + 1, column);
    return startsAcross || startsDown ? ++clueNumber : null;
  }));
}

type HomeGamePreviewProps = {
  game: keyof typeof previews | "backword" | "decifr" | "midword";
};

export function HomeGamePreview({ game }: HomeGamePreviewProps) {
  if (game === "backword") return <BackwordHomePreview />;
  if (game === "decifr") return <DecifrHomePreview />;
  if (game === "midword") return <MidwordHomePreview />;

  const rows = previews[game];
  const cells = rows.join("");
  const clueNumbers = game === "anagram" ? [] : crosswordPreviewNumbers(rows);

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
            {clueNumbers[index] ? <small className="home-game-preview__clue-number">{clueNumbers[index]}</small> : null}
          </span>
        ))}
      </div>
    </div>
  );
}
