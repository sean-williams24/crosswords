import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { localDateString, secondsUntilNextLocalMidnight } from "../features/backword/date";
import { saveDeduceProgress, syncDeduceProgress, type DeduceProgress, type DeducePuzzle } from "../features/sixLetter/daily";
import { restoreRound, updateRound, type Action, type Round } from "../features/sixLetter/round";
import { useDeduceDay } from "../features/sixLetter/useDeduceDay";
import { SixLetterPageLayout } from "../features/sixLetter/SixLetterPageLayout";
import { buildDeduceStats } from "../features/sixLetter/deduceStats";
import { useDeduceHistory } from "../features/sixLetter/useDeduceHistory";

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
  const history = useDeduceHistory(account, date, ready);
  const stats = useMemo(() => buildDeduceStats(history, date), [date, history]);
  return (
    <DailyDeduceGame key={`${account ?? "guest"}:${date}`} account={account} puzzle={ready ? puzzle : null} progress={progress} stats={stats}>
      <div className="six-letter-unavailable">
        <h1>Deduce</h1>
        {!ready || status === "loading" ? <p role="status">Loading today’s puzzle…</p>
          : status === "offline" ? <p>Today’s puzzle couldn’t load. Reconnect to try again.</p>
          : <p>Today’s puzzle is unavailable.</p>}
        <Link to="/">Back to Intervls</Link>
      </div>
    </DailyDeduceGame>
  );
}

function DailyDeduceGame({ account, puzzle, progress, stats, children }: {
  account?: string;
  puzzle: DeducePuzzle | null;
  progress: DeduceProgress | null;
  stats: ReturnType<typeof buildDeduceStats>;
  children: ReactNode;
}) {
  const answer = puzzle?.answer;
  const date = puzzle?.date;
  const restored = useMemo(() => answer ? restoreRound(answer, progress?.guesses) : null, [answer, progress]);
  const [played, setPlayed] = useState<Round | null>(null);
  const round = played ?? restored;
  const activeRound = useRef(round);
  useLayoutEffect(() => { activeRound.current = round; }, [round]);

  const dispatch = useCallback((action: Action) => {
    const previous = activeRound.current;
    if (!previous || !date) return;
    const next = updateRound(previous, action);
    if (next === previous) return;
    activeRound.current = next;
    setPlayed(next);
    if (next.guesses !== previous.guesses) {
      const submission = saveDeduceProgress(account, date, next.guesses.map((guess) => guess.word));
      if (account) void syncDeduceProgress(account, date, submission).catch(() => undefined);
    }
  }, [account, date]);

  const game = puzzle && round ? { round, dispatch, animateWin: played !== null } : undefined;
  return <SixLetterPageLayout game={game} stats={stats}>{children}</SixLetterPageLayout>;
}
