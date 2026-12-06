import type { ComponentPropsWithoutRef } from "react";

const actions = {
  "give-up": {
    label: "Give up",
    icon: <svg viewBox="0 0 24 24"><path d="M5 21V3m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></svg>
  },
  hint: { label: "Hint", icon: "💡" },
  "crossword-hint": {
    label: "Hint",
    icon: <svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-5 12c1.3 1.3 2 2.6 2 4h6c0-1.4.7-2.7 2-4a7 7 0 0 0-5-12ZM9 20h6a3 3 0 0 1-6 0Z" /></svg>
  },
  clues: {
    label: "Clues",
    icon: <svg viewBox="0 0 20 20"><path d="M2 2h4v4H2zM8 2h4v4H8zM14 2h4v4h-4zM2 8h4v4H2zM8 8h4v4H8zM14 8h4v4h-4zM2 14h4v4H2zM8 14h4v4H8zM14 14h4v4h-4z" /></svg>
  },
  stats: { label: "Stats", icon: "🧠" },
  rules: { label: "Rules", icon: "ⓘ" }
};

type GameActionButtonProps = Omit<ComponentPropsWithoutRef<"button">, "children" | "className" | "type"> & {
  action: keyof typeof actions;
  label?: string;
};

export function GameActionButton({ action, label, ...props }: GameActionButtonProps) {
  const { icon, label: defaultLabel } = actions[action];
  return (
    <button {...props} className={`bw-icon-button bw-game-action bw-game-action--${action}`} type="button">
      <span aria-hidden="true" className="bw-game-action__icon">{icon}</span>
      <span>{label ?? defaultLabel}</span>
    </button>
  );
}
