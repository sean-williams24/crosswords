const rows = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"]
];

type BackwordKeyboardProps = {
  ariaLabel?: string;
  disabled: boolean;
  feedback?: Partial<Record<string, { status: string; label: string }>>;
  onDelete: () => void;
  onLetter: (letter: string) => void;
};

export function BackwordKeyboard({
  ariaLabel = "Backword keyboard",
  disabled,
  feedback,
  onDelete,
  onLetter
}: BackwordKeyboardProps) {
  return (
    <div aria-label={ariaLabel} className="bw-keyboard" role="group">
      {rows.map((row, rowIndex) => (
        <div className="bw-keyboard-row" key={row.join("")}>
          {row.map((letter) => {
            const result = feedback?.[letter];
            return (
              <button
                aria-label={result ? `${letter}, ${result.label}` : letter}
                className="bw-key"
                data-feedback={result?.status}
                disabled={disabled}
                key={letter}
                onClick={() => onLetter(letter)}
                type="button"
              >
                {letter}
              </button>
            );
          })}
          {rowIndex === rows.length - 1 ? (
            <button
              aria-label="Delete letter"
              className="bw-key bw-key-delete"
              disabled={disabled}
              onClick={onDelete}
              type="button"
            >
              ⌫
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
