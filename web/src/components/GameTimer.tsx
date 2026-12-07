import { formatCompactDuration } from "../features/timing/formatCompactDuration";
import "./GameTimer.css";

export function GameTimer({ seconds }: { seconds: number | null | undefined }) {
  return <div aria-label="Elapsed time" className="game-timer" role="timer">
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="13" r="8" />
      <path d="M12 13V8m-3-5h6M7 6 5.5 4.5" />
    </svg>
    <strong>{seconds == null ? "–" : formatCompactDuration(seconds)}</strong>
  </div>;
}
