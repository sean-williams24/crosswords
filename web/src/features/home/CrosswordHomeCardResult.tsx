import type { DashboardStatusTone } from "./backwordStatus";
import { HomeGameScore } from "./HomeGameScore";

export function CrosswordHomeCardResult({ score, size, tone }: {
  score?: number | null;
  size?: string;
  tone: DashboardStatusTone;
}) {
  const isComplete = tone === "solved" || tone === "failed";
  const finalScore = isComplete ? score : null;
  if (finalScore == null && !size) return null;

  return (
    <span className="home-crossword-card__result">
      {finalScore != null ? <HomeGameScore score={finalScore} /> : <span className="home-crossword-card__size">{size}</span>}
    </span>
  );
}
