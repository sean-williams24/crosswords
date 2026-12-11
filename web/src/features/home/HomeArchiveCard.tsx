import { useId } from "react";
import { Link } from "react-router-dom";
import { archiveGames } from "../archive/archiveGames";
import { useAuth } from "../auth/AuthProvider";

export function HomeArchiveCard() {
  const { entitlement } = useAuth();
  const descriptionId = useId();
  const destination = entitlement?.isPro ? "/archive" : "/pro?return_to=%2Farchive";

  return (
    <Link aria-label="Archive" aria-describedby={descriptionId} className="home-game-card home-game-card--archive" to={destination}>
      <div className="home-game-card__identity home-archive-card__identity">
        <div className="home-archive-card__title">
          <HomeArchiveIcon />
          <p className="home-game-card__title">Archive</p>
        </div>
        <p className="home-archive-card__description" id={descriptionId}>
          <span className="home-archive-card__compact-summary">Unlock the full archive for all six games</span>
          <span className="home-archive-card__expanded-summary">Catch up on missed puzzles. Browse past editions by month.</span>
        </p>
        <div className="home-archive-card__contents">
          <ul aria-label="Games in the archive" className="home-archive-card__games" role="list">
            {Object.entries(archiveGames).map(([id, { label }]) => <li key={id}>{label}</li>)}
          </ul>
          {!entitlement?.isPro ? <p className="home-archive-card__pro">Included with Pro</p> : null}
        </div>
      </div>
    </Link>
  );
}

export function HomeArchiveIcon() {
  return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
    <rect height="5" rx="1" stroke="currentColor" strokeWidth="1.7" width="20" x="2" y="3" />
    <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
  </svg>;
}
