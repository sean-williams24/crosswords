import { DailyGameCard } from "../home/DailyGameCard";
import { decifrPoints, restoreRound } from "./round";
import { useDecifrDay } from "./useDecifrDay";

export function DecifrHomeCard({ account, date, streak = 0 }: { account?: string; date: string; streak?: number }) {
  const { puzzle, progress } = useDecifrDay(account, date);
  if (!puzzle) return null;
  const round = restoreRound(puzzle.answer, progress?.guesses);
  const score = round.status === "won" ? decifrPoints(round.guesses.length) : round.status === "lost" ? 0 : null;
  const status = round.status === "won" ? { label: "Solved", tone: "solved" as const }
    : round.status === "lost" ? { label: "Unsolved", tone: "failed" as const }
    : progress ? { label: "In Progress", tone: "progress" as const }
    : { label: "New", tone: "new" as const };

  return (
    <div className={`home-dashboard__game home-dashboard__game--decifr daily-decifr${score === null ? "" : " is-daily-finished"}`}>
      <DailyGameCard className="home-game-card--decifr"
        destination="/decifr" score={score} status={status} streak={streak} title="Decifr" />
    </div>
  );
}
