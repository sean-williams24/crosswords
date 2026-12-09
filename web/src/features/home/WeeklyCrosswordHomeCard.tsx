import { Link } from "react-router-dom";
import { HomeGameScore } from "./DailyGameCard";
import { HomeGameIssueNumber } from "./HomeGameIssueNumber";
import { HomeGamePreview } from "./HomeGamePreview";
import { HomeGameStreak } from "./HomeGameStreak";
import type { DashboardStatus } from "./backwordStatus";

type WeeklyCrosswordHomeCardProps = {
  isPro: boolean;
  issueNumber: number | null;
  score: number | null;
  status: DashboardStatus;
  streak: number;
};

export function WeeklyCrosswordHomeCard({ isPro, issueNumber, score, status, streak }: WeeklyCrosswordHomeCardProps) {
  return (
    <Link
      aria-label={issueNumber === null ? "Pro Crossword" : `Pro Crossword, issue #${issueNumber}`}
      className="weekly-card"
      to={isPro ? "/weekly-crossword" : "/pro?return_to=%2Fweekly-crossword"}
    >
      <HomeGameStreak streak={streak} unit="week" />
      <span className="weekly-card__identity">
        <span className="weekly-card__title">PRO CROSSWORD</span>
        <small className="weekly-card__description">13×13</small>
      </span>
      <HomeGamePreview game="weekly" />
      <span className="weekly-card__details">
        {isPro && score !== null ? <span className="home-game-card__stats weekly-card__stats"><HomeGameScore score={score} /></span> : null}
        <span className="weekly-card__status">
          <span className={`home-status home-status--${isPro ? status.tone : "pro-only"}`}>{isPro ? status.label : "Pro Only"}</span>
        </span>
        <HomeGameIssueNumber className="weekly-card__issue" issueNumber={issueNumber} />
      </span>
    </Link>
  );
}
