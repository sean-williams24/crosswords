import { DailyGameCard } from "../home/DailyGameCard";
import { restoreRound } from "./round";
import { useDeduceDay } from "./useDeduceDay";

export function DeduceHomeCard({ account, date }: { account?: string; date: string }) {
  const { puzzle, progress } = useDeduceDay(account, date);
  if (!puzzle) return null;
  const round = restoreRound(puzzle.answer, progress?.guesses);
  const status = round.status === "won" ? { label: "Solved", tone: "solved" as const }
    : round.status === "lost" ? { label: "Unsolved", tone: "failed" as const }
    : progress ? { label: "In Progress", tone: "progress" as const }
    : { label: "New", tone: "new" as const };

  return (
    <div className="home-dashboard__game home-dashboard__game--deduce">
      <DailyGameCard className="home-game-card--deduce"
        destination="/deduce" status={status} title="Deduce" />
    </div>
  );
}
