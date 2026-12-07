import { formatDuration } from "../engine";
import type { CrosswordStats } from "../types";

const dateFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });

export function CrosswordStatsHistory({ rows, title = "LAST 14 DAYS" }: {
  rows: CrosswordStats["history"];
  title?: string;
}) {
  return <section className="bw-history">
    <h3>{title}</h3>
    <div aria-label={title} className="bw-history-table cw-history-table" role="table">
      <div className="bw-history-heading" role="row">
        <span role="columnheader">Date</span><span role="columnheader">Score</span><span role="columnheader">Time</span>
      </div>
      {rows.map(row => {
        const [year, month, day] = row.date.split("-").map(Number);
        const scoreTone = row.score === 5 ? "is-perfect" : row.score === 0 ? "is-zero" : "";
        return <div className="bw-history-row" key={row.date} role="row">
          <span role="cell">
            <time className={row.isToday ? "is-today" : undefined} dateTime={row.date}>
              {dateFormatter.format(new Date(year, month - 1, day, 12))}
            </time>
            {row.isToday ? <small className="is-today">TODAY</small> : null}
            {row.outcome === "solved" ? <small className="is-solved">SOLVED</small> : null}
          </span>
          <strong className={`bw-score-chip ${scoreTone}`} role="cell">{row.score}</strong>
          <span className={row.solveTimeSeconds === null ? "is-no-time" : "is-solved"} role="cell">
            {formatDuration(row.solveTimeSeconds)}
          </span>
        </div>;
      })}
    </div>
  </section>;
}
