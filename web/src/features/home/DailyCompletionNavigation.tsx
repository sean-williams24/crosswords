import { useEffect, useId, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { localDateString } from "../backword/date";
import { cachedDecifrPuzzle, loadDecifrPuzzle } from "../sixLetter/daily";
import { beginDailyAttempt, dailyCompletionActions, dailyGameNames, dailyGamePaths, type DailyGame } from "./dailyChallenge";
import { HomeArchiveIcon } from "./HomeArchiveCard";
import { loadDailyChallenge } from "./loadDailyChallenge";
import { useHomeGameIssueNumbers } from "./useHomeGameIssueNumbers";
import "../../components/GameCompletionControls.css";

const gameCards = {
  backword: "home-game-card home-game-card--backword",
  crossword: "home-game-card home-game-card--crossword",
  anagram: "home-game-card home-game-card--anagram",
  midword: "home-game-card home-game-card--midword",
  decifr: "home-game-card home-game-card--decifr",
  proCrossword: "weekly-card"
} as const;

export function DailyCompletionNavigation({ date, game, onClose }: {
  date: string;
  game: DailyGame;
  onClose: () => void;
}) {
  const { entitlement, user } = useAuth();
  const issueNumbers = useHomeGameIssueNumbers(date, null);
  const archiveDescriptionId = useId();
  const [loadedDecifrDate, setLoadedDecifrDate] = useState<string>();
  useEffect(() => {
    if (game === "decifr" || cachedDecifrPuzzle(date)) return;
    const request = new AbortController();
    void loadDecifrPuzzle(date, request.signal).then(puzzle => {
      if (!request.signal.aborted) setLoadedDecifrDate(puzzle?.date);
    }).catch(() => undefined);
    return () => request.abort();
  }, [date, game]);
  const snapshot = loadDailyChallenge(date, user?.id);
  const available = new Set((Object.keys(dailyGamePaths) as DailyGame[]).filter(game =>
    game === "decifr" ? cachedDecifrPuzzle(date) !== null || loadedDecifrDate === date : issueNumbers[game] != null
  ));
  const actions = dailyCompletionActions(snapshot, game, available);
  if (!actions.length) return null;

  const proDestination = (path: string) => entitlement?.isPro ? path : `/pro?return_to=${encodeURIComponent(path)}`;
  const follow = (event: MouseEvent<HTMLAnchorElement>, next?: DailyGame) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const now = new Date();
    if (date !== localDateString(now)) {
      event.preventDefault();
      return;
    }
    if (next) beginDailyAttempt(next, snapshot, user?.id, now);
    onClose();
  };

  return <nav aria-label="Keep playing" className="completion-navigation">
    {actions.map(action => {
      if (action === "archive") return <Link
        aria-describedby={archiveDescriptionId}
        aria-label="Archive"
        className="completion-navigation__card completion-navigation__archive home-game-card home-game-card--archive"
        key={action}
        onClick={event => follow(event)}
        replace
        to={proDestination("/archive")}
      >
        <span className="completion-navigation__archive-icon"><HomeArchiveIcon /></span>
        <span className="completion-navigation__archive-text">
          <strong>ARCHIVE</strong>
          <span id={archiveDescriptionId}>Play past puzzles for all 5 games</span>
        </span>
        <Chevron />
      </Link>;

      const weekly = action === "proCrossword";
      return <Link
        aria-label={`Play ${weekly ? "Pro Crossword" : dailyGameNames[action]}`}
        className={`completion-navigation__card completion-navigation__play ${gameCards[action]}`}
        key={action}
        onClick={event => follow(event, weekly ? undefined : action)}
        replace
        to={weekly ? proDestination("/weekly-crossword") : dailyGamePaths[action]}
      >
        <GameWordmark game={action} />
        <span className="completion-navigation__label">Play now</span>
        <Chevron />
      </Link>;
    })}
  </nav>;
}

function GameWordmark({ game }: { game: DailyGame | "proCrossword" }) {
  switch (game) {
    case "backword":
      return <img alt="" className="completion-navigation__backword-logo" src="/brand/backword-logo.png" />;
    case "midword":
      return <img alt="" className="completion-navigation__midword-logo" src="/brand/midword-logo-light.png" />;
    case "crossword":
      return <strong aria-hidden="true" className="completion-navigation__quick-title">QUICK CROSSWORD</strong>;
    case "anagram":
      return <strong aria-hidden="true" className="completion-navigation__anagram-title">ANAGRAM</strong>;
    case "decifr":
      return <strong aria-hidden="true" className="completion-navigation__decifr-title">DECIFR</strong>;
    case "proCrossword":
      return <strong aria-hidden="true" className="weekly-card__title">PRO<br />CROSSWORD</strong>;
  }
}

function Chevron() {
  return <svg aria-hidden="true" className="completion-navigation__chevron" fill="none" viewBox="0 0 12 12">
    <path d="m4 2 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
  </svg>;
}
