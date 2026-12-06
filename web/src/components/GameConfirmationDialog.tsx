import { useEffect, useRef } from "react";

export type GameConfirmationGame = "anagram" | "midword" | "backword" | "daily_crossword" | "weekly_crossword";

const copy = {
  giveUp: { title: "Give up?", confirm: "Give up and reveal", cancel: "Keep playing" },
  crosswordHint: { title: "Use a hint?", confirm: "Reveal clue", cancel: "Cancel" },
  hint: { title: "Reveal a letter?", confirm: "Reveal letter (+30s)", cancel: "Cancel" }
};

export function GameConfirmationDialog({ game, kind, description, ariaLabel, onClose, onConfirm }: {
  game: GameConfirmationGame;
  kind: keyof typeof copy;
  description: string;
  ariaLabel?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { title, confirm, cancel } = copy[kind];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  return <div className="game-confirmation-backdrop" onClick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section aria-label={ariaLabel ?? title} aria-modal="true" className={`game-confirmation-dialog game-confirmation-dialog--${game}`} role="dialog">
      <button aria-label="Close" className="game-confirmation-close" onClick={onClose} ref={closeRef} type="button">×</button>
      <h2>{title}</h2>
      <p>{description}</p>
      <button className="game-confirmation-primary" onClick={onConfirm} type="button">{confirm}</button>
      <button onClick={onClose} type="button">{cancel}</button>
    </section>
  </div>;
}
