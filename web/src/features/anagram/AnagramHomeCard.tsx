import { HomeGameBadges } from "../home/HomeGameBadges";
import { Link } from "react-router-dom";
import { DashboardStatusLabel } from "../home/DashboardStatusLabel";
import { HomeGameCardHeading } from "../home/HomeGameCardHeading";
import { HomeGameScore } from "../home/HomeGameScore";
import { HomeGamePreview } from "../home/HomeGamePreview";
import type { DashboardStatus } from "../home/backwordStatus";

export function AnagramHomeCard({ issueNumber, status, score, streak }: {
  issueNumber: number | null; status: DashboardStatus; score: number | null; streak: number;
}) {
  return <Link aria-label={issueNumber === null ? "Anagram" : `Anagram, issue #${issueNumber}`} className="home-game-card home-game-card--anagram" to="/anagram">
    <div className="anagram-home-card__identity">
      <HomeGameCardHeading issueNumber={issueNumber} issueClassName="anagram-home-card__issue">
        <strong>ANAGRAM</strong>
      </HomeGameCardHeading>
    </div>
    <HomeGamePreview game="anagram" />
    <div className="anagram-home-card__details">
      {score !== null ? <div className="home-game-card__stats anagram-home-card__stats">
        {score !== null ? <HomeGameScore score={score} /> : null}
      </div> : null}
      <HomeGameBadges streak={streak}>
        <DashboardStatusLabel status={status} />
      </HomeGameBadges>
    </div>
  </Link>;
}
