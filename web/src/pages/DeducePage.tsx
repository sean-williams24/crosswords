import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { localDateString, secondsUntilNextLocalMidnight } from "../features/backword/date";
import { saveDeduceProgress, syncDeduceProgress, type DeduceProgress, type DeducePuzzle } from "../features/sixLetter/daily";
import { restoreRound, updateRound, type Action } from "../features/sixLetter/round";
import { useDeduceDay } from "../features/sixLetter/useDeduceDay";
import { SixLetterGame } from "../features/sixLetter/SixLetterGame";

export function DeducePage() {
  const { ready, user } = useAuth();
  const [date, setDate] = useState(localDateString);
  useEffect(() => {
    let timer: number;
    function updateDate() {
      window.clearTimeout(timer);
      setDate(localDateString());
      timer = window.setTimeout(updateDate, secondsUntilNextLocalMidnight() * 1000);
    }
    updateDate();
    window.addEventListener("focus", updateDate);
    document.addEventListener("visibilitychange", updateDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", updateDate);
      document.removeEventListener("visibilitychange", updateDate);
    };
  }, []);
  const account = ready ? user?.id : undefined;
  const { puzzle, progress, status } = useDeduceDay(account, date);
  if (ready && puzzle) {
    return <DailyDeduceGame key={`${account ?? "guest"}:${date}`} account={account} puzzle={puzzle} progress={progress} />;
  }
  return (
    <main className="six-letter-unavailable">
      <h1>Deduce</h1>
      {!ready || status === "loading" ? <p role="status">Loading today’s puzzle…</p>
        : status === "offline" ? <p>Today’s puzzle couldn’t load. Reconnect to try again.</p>
        : <p>Today’s puzzle is unavailable.</p>}
      <Link to="/">Back to Intervls</Link>
    </main>
  );
}

function DailyDeduceGame({ account, puzzle, progress }: {
  account?: string;
  puzzle: DeducePuzzle;
  progress: DeduceProgress | null;
}) {
  const [round, setRound] = useState(() => restoreRound(puzzle.answer, progress?.guesses));
  const activeRound = useRef(round);
  const hasInput = useRef(false);
  useEffect(() => {
    if (hasInput.current || !progress) return;
    const restored = restoreRound(puzzle.answer, progress.guesses);
    activeRound.current = restored;
    setRound(restored);
  }, [progress, puzzle.answer]);

  const dispatch = useCallback((action: Action) => {
    const previous = activeRound.current;
    const next = updateRound(previous, action);
    if (next === previous) return;
    hasInput.current = true;
    activeRound.current = next;
    setRound(next);
    if (next.guesses !== previous.guesses) {
      const submission = saveDeduceProgress(account, puzzle.date, next.guesses.map((guess) => guess.word));
      if (account) void syncDeduceProgress(account, puzzle.date, submission).catch(() => undefined);
    }
  }, [account, puzzle.date]);

  return <SixLetterGame round={round} dispatch={dispatch} />;
}
