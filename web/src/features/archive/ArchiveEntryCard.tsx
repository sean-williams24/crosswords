import { Link } from "react-router-dom";
import type { MidwordPuzzle } from "../midword/engine";
import { midwordStatus } from "../midword/engine";
import { createMidwordStorage } from "../midword/storage";
import type { AnagramPuzzle } from "../anagram/engine";
import { createAnagramStorage } from "../anagram/storage";
import { backwordDashboardStatus } from "../home/backwordStatus";
import { crosswordDashboardStatus, weeklyCrosswordDashboardStatus } from "../crossword/engine";
import { createCrosswordStorage } from "../crossword/storage";
import type { CrosswordPuzzle } from "../crossword/types";
import type { DashboardStatus } from "../home/backwordStatus";
import type { BackwordWord } from "../backword/types";
import type { CrosswordDashboardStatus } from "../crossword/types";
import type { DecifrHistoryEntry, DecifrPuzzle } from "../sixLetter/daily";

export type ArchiveGameType = "decifr" | "backword" | "daily" | "weekly" | "anagram" | "midword";

type ArchiveEntryCardProps = {
  gameType: ArchiveGameType;
  item: BackwordWord | CrosswordPuzzle | AnagramPuzzle | MidwordPuzzle | DecifrPuzzle;
  decifrHistoryEntry?: DecifrHistoryEntry;
  userId?: string;
};

function formattedDate(date: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(new Date(`${date}T12:00:00`));
}

function destination(gameType: ArchiveGameType, date: string) {
  switch (gameType) {
    case "decifr": return `/decifr/${date}`;
    case "backword": return `/backword/${date}`;
    case "daily": return `/crossword/${date}`;
    case "weekly": return `/weekly-crossword/${date}`;
    case "anagram": return `/anagram/${date}`;
    case "midword": return `/midword/${date}`;
  }
}

function isCrosswordStatus(
  status: DashboardStatus | CrosswordDashboardStatus
): status is CrosswordDashboardStatus {
  return "score" in status;
}

export function ArchiveEntryCard({ gameType, item, userId, decifrHistoryEntry }: ArchiveEntryCardProps) {
  if (gameType === "decifr") {
    const score = decifrHistoryEntry?.score ?? null;
    const tone = score !== null ? (score > 0 ? "solved" : "failed") : decifrHistoryEntry?.guessCount ? "progress" : "new";
    const label = { solved: "Solved", failed: "Failed", progress: "In Progress", new: "New" }[tone];
    const date = formattedDate(item.date);
    return (
      <Link aria-label={`${date}, ${label}`} className="archive-entry-card archive-entry-card--decifr" to={destination(gameType, item.date)}>
        <div className="archive-entry-card__main"><p>DECIFR</p><time dateTime={item.date}>{date}</time></div>
        <div className="archive-entry-card__status"><span className={`home-status home-status--${tone}`}>{label}</span>{score !== null ? <strong>{score}/5</strong> : null}</div>
      </Link>
    );
  }
  if (gameType === "midword") {
    const midword = item as MidwordPuzzle;
    const progress = createMidwordStorage(window.localStorage, { userId }).loadProgress(item.date);
    const status = midwordStatus(progress);
    return <Link aria-label={`${formattedDate(item.date)}, ${status.label}`} className="archive-entry-card archive-entry-card--midword" to={destination(gameType, item.date)}>
      <div className="archive-entry-card__main"><p>MIDWORD</p><h3>#{midword.puzzleNumber}</h3><time dateTime={item.date}>{formattedDate(item.date)}</time></div>
      <div className="archive-entry-card__status"><span className={`home-status home-status--${status.tone}`}>{status.label}</span>{progress.completedAt ? <strong>{progress.releaseDateScore}/5</strong> : null}</div>
    </Link>;
  }
  if (gameType === "anagram") {
    const anagram = item as AnagramPuzzle;
    const progress = createAnagramStorage(window.localStorage, { userId }).loadProgress(anagram);
    const label = progress?.outcome === "solved" ? "Solved" : progress?.outcome === "gave_up" ? "Gave up" : progress ? "In Progress" : "New";
    const tone = progress?.outcome === "solved" ? "solved" : progress?.outcome === "gave_up" ? "failed" : progress ? "progress" : "new";
    return <Link aria-label={`${formattedDate(item.date)}, ${label}`} className="archive-entry-card archive-entry-card--anagram" to={destination(gameType, item.date)}>
      <div className="archive-entry-card__main"><p>ANAGRAM</p><h3>#{anagram.puzzleNumber}</h3><time dateTime={item.date}>{formattedDate(item.date)}</time></div>
      <div className="archive-entry-card__status"><span className={`home-status home-status--${tone}`}>{label}</span>{progress?.outcome ? <strong>{progress.releaseDateScore}/5</strong> : null}</div>
    </Link>;
  }
  const isBackword = gameType === "backword";
  const word = isBackword ? item as BackwordWord : null;
  const puzzle = isBackword ? null : item as CrosswordPuzzle;
  const storage = puzzle ? createCrosswordStorage(window.localStorage, { kind: gameType === "weekly" ? "weekly" : "daily", userId }) : null;
  const progress = puzzle && storage ? storage.loadProgress(puzzle) : null;
  const status = word
    ? backwordDashboardStatus(window.localStorage, word.date, userId)
    : gameType === "weekly"
      ? weeklyCrosswordDashboardStatus(progress, new Date(), storage?.loadAllProgress())
      : crosswordDashboardStatus(progress, new Date(), storage?.loadAllProgress());
  const progressFraction = puzzle && progress
    ? progress.entries.flat().filter((entry) => entry !== null).length /
      Math.max(1, puzzle.cells.flat().filter((cell) => cell.letter !== null).length)
    : 0;

  return (
    <Link aria-label={`${formattedDate(item.date)}, ${status.label}`} className={`archive-entry-card archive-entry-card--${gameType}`} to={destination(gameType, item.date)}>
      <div className="archive-entry-card__main">
        <p>{isBackword ? "BACKWORD" : gameType === "weekly" ? "PRO CROSSWORD" : "QUICK CROSSWORD"}</p>
        <h3>{word ? word.clue.toUpperCase() : `#${puzzle?.puzzleNumber}`}</h3>
        <time dateTime={item.date}>{formattedDate(item.date)}</time>
      </div>
      <div className="archive-entry-card__status">
        <span className={`home-status home-status--${status.tone}`}>{status.label}</span>
        {isCrosswordStatus(status) && status.score !== null ? <strong>{status.score}/5</strong> : null}
      </div>
      {progressFraction > 0 && progressFraction < 1 ? (
        <span aria-label={`${Math.round(progressFraction * 100)}% complete`} className="archive-entry-card__progress"><i style={{ width: `${progressFraction * 100}%` }} /></span>
      ) : null}
    </Link>
  );
}
