const previews = {
  decifr: ["*+**++", "......"],
  backword: ["T*+**"],
  midword: ["..R.."],
  anagram: ["TAESR"],
  crossword: ["**.**", "****.", "**+**", ".****", "**.**"],
  weekly: ["**.***.", "*****.*", ".***.**", "..*+*..", "**.***.", "*.*****", ".***.**"]
} as const;

type HomeGamePreviewProps = {
  game: keyof typeof previews;
};

export function HomeGamePreview({ game }: HomeGamePreviewProps) {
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
