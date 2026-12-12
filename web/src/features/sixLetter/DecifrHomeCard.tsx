import { DailyGameCard } from "../home/DailyGameCard";
import { HomeDashboardLoadingCard } from "../home/HomeDashboardLoadingCard";
import { HomeGamePreview } from "../home/HomeGamePreview";
import { decifrIssueNumber, decifrPuzzleHistoryEntry, type DecifrHistoryEntry } from "./daily";
import { useDecifrDay } from "./useDecifrDay";

export function DecifrHomeCard({ account, date, historyEntry, streak = 0 }: { account?: string; date: string; historyEntry?: DecifrHistoryEntry; streak?: number }) {
  const { puzzle, progress, status: loadStatus } = useDecifrDay(account, date);
  if (!puzzle) {
    return loadStatus === "loading" ? <HomeDashboardLoadingCard variant="decifr" /> : (
      <div className="home-dashboard__game home-dashboard__game--decifr home-dashboard__game--unavailable daily-decifr">
        <div className="home-game-card home-game-card--decifr">
          <div className="home-game-card__identity">
            <p className="home-game-card__title">Decifr</p>
          </div>
          <HomeGamePreview game="decifr" />
          <div className="home-game-card__details">
            <span className="home-status">{loadStatus === "offline" ? "Offline" : "Unavailable today"}</span>
          </div>
        </div>
      </div>
    );
  }
  const { score, guessCount } = decifrPuzzleHistoryEntry(puzzle, progress, historyEntry);
  const status = score !== null && score > 0 ? { label: "Solved", tone: "solved" as const }
    : score === 0 ? { label: "Unsolved", tone: "failed" as const }
    : guessCount ? { label: "In Progress", tone: "progress" as const }
    : { label: "New", tone: "new" as const };

  return (
    <div className={`home-dashboard__game home-dashboard__game--decifr daily-decifr${score === null ? "" : " is-daily-finished"}`}>
      <DailyGameCard className="home-game-card--decifr"
        destination="/decifr" issueNumber={decifrIssueNumber(puzzle.date)} preview="decifr"
        score={score} status={status} streak={streak} title="Decifr" />
    </div>
  );
}
