import { HomeGameBadges } from "../home/HomeGameBadges";
import { Link } from "react-router-dom";
import { DashboardStatusLabel } from "../home/DashboardStatusLabel";
import { HomeGameCardHeading } from "../home/HomeGameCardHeading";
import { HomeGameScore } from "../home/HomeGameScore";
import { HomeGamePreview } from "../home/HomeGamePreview";
import { midwordStatus, type MidwordProgress } from "./engine";

export function MidwordHomeCard({ issueNumber, progress, streak = 0 }: { issueNumber: number | null; progress: MidwordProgress; streak?: number }) {
  return <Link aria-label={issueNumber === null ? "Midword" : `Midword, issue #${issueNumber}`} className="home-game-card home-game-card--midword" to="/midword">
    <div className="midword-home-card__identity">
      <HomeGameCardHeading issueNumber={issueNumber}>
        <img alt="Midword" src="/brand/midword-logo-light.png" />
      </HomeGameCardHeading>
    </div>
    <HomeGamePreview game="midword" />
    <div className="midword-home-card__details">
      {progress.completedAt ? <HomeGameScore score={progress.releaseDateScore} /> : null}
      <HomeGameBadges streak={streak}>
        <DashboardStatusLabel status={midwordStatus(progress)} />
      </HomeGameBadges>
    </div>
  </Link>;
}
