import { HomeGameBadges } from "./HomeGameBadges";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { DashboardStatus } from "./backwordStatus";
import { CrosswordHomeCardResult } from "./CrosswordHomeCardResult";
import { DashboardStatusLabel } from "./DashboardStatusLabel";
import { HomeGameCardHeading } from "./HomeGameCardHeading";
import { HomeGamePreview } from "./HomeGamePreview";
import { HomeGameScore } from "./HomeGameScore";

type DailyGameCardProps = {
  children?: ReactNode;
  className: "home-game-card--backword" | "home-game-card--crossword" | "home-game-card--anagram" | "home-game-card--decifr";
  description?: string;
  destination: string;
  issueNumber?: number | null;
  preview?: "backword" | "crossword" | "decifr";
  score?: number | null;
  streak?: number;
  status: DashboardStatus;
  title: string;
};

export function DailyGameCard({
  children,
  className,
  description,
  destination,
  issueNumber = null,
  preview,
  score,
  streak = 0,
  status,
  title
}: DailyGameCardProps) {
  const isCrossword = className === "home-game-card--crossword";
  return (
    <Link aria-label={issueNumber === null ? title : `${title}, issue #${issueNumber}`} className={`home-game-card ${className}`} to={destination}>
      <div className="home-game-card__identity">
        <HomeGameCardHeading issueNumber={issueNumber}>
          {children ?? <span className="home-game-card__title">{title}</span>}
        </HomeGameCardHeading>
      </div>
      {preview ? <HomeGamePreview game={preview} /> : null}
      <div className="home-game-card__details">
        {!isCrossword ? (
          <div className="home-game-card__stats">
            {score !== null && score !== undefined ? <HomeGameScore score={score} /> : null}
          </div>
        ) : null}
        <HomeGameBadges streak={streak}>
          <DashboardStatusLabel status={status} />
        </HomeGameBadges>
        {isCrossword ? <CrosswordHomeCardResult score={score} size={description} tone={status.tone} />
          : description ? <p className="home-game-card__description">{description}</p> : null}
      </div>
    </Link>
  );
}
