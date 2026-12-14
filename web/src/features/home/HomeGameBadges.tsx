import type { ReactNode } from "react";
import { HomeGameStreak } from "./HomeGameStreak";

export function HomeGameBadges({ streak, unit = "day", children }: {
  streak: number;
  unit?: "day" | "week";
  children: ReactNode;
}) {
  return (
    <span className="home-game-card__badges">
      <HomeGameStreak streak={streak} unit={unit} />
      {children}
    </span>
  );
}
