import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { isLocalDateString, localDateString, secondsUntilNextLocalMidnight } from "../features/backword/date";
import { ProAccessRedirect } from "../features/pro/ProAccessRedirect";
import { saveDecifrProgress, syncDecifrProgress, type DecifrProgress, type DecifrPuzzle } from "../features/sixLetter/daily";
import { restoreRound, updateRound, type Action, type Round } from "../features/sixLetter/round";
import { useDecifrDay } from "../features/sixLetter/useDecifrDay";
import { SixLetterPageLayout } from "../features/sixLetter/SixLetterPageLayout";
import { buildDecifrStats } from "../features/sixLetter/decifrStats";
import { useDecifrHistory } from "../features/sixLetter/useDecifrHistory";

export function DecifrPage() {
  const { date: routeDate } = useParams<{ date?: string }>();
  const { ready, user, entitlement, entitlementReady } = useAuth();
  const [today, setToday] = useState(localDateString);
  useEffect(() => {
    let timer: number;
    function updateDate() {
      window.clearTimeout(timer);
      setToday(localDateString());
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
  const date = routeDate ?? today;
  if (routeDate && !isLocalDateString(routeDate)) {
    return <SixLetterPageLayout><DecifrUnavailable message="Invalid Decifr date." /></SixLetterPageLayout>;
  }
  if (date > today) {
    return <SixLetterPageLayout><DecifrUnavailable message="This Decifr has not been released yet." /></SixLetterPageLayout>;
  }
  if (!ready || (date < today && user && !entitlementReady)) {
    return <SixLetterPageLayout><DecifrUnavailable message={date === today ? "Loading today’s puzzle…" : "Checking Pro access…"} loading /></SixLetterPageLayout>;
  }
  if (date < today && !entitlement?.isPro) {
    return <ProAccessRedirect feature="archive" returnTo={`/decifr/${date}`} />;
  }
  return <DecifrRelease account={user?.id} date={date} today={today} key={`${user?.id ?? "guest"}:${date}`} />;
}

function DecifrRelease({ account, date, today }: { account?: string; date: string; today: string }) {
  const { puzzle, progress, status } = useDecifrDay(account, date);
  const history = useDecifrHistory(account, today);
  const stats = useMemo(() => buildDecifrStats(history, today), [today, history]);
  const puzzleLabel = date === today ? "Today’s puzzle" : "This puzzle";
  const message = status === "loading" ? (date === today ? "Loading today’s puzzle…" : "Loading puzzle…")
    : status === "offline" ? `${puzzleLabel} couldn’t load. Reconnect to try again.`
    : `${puzzleLabel} is unavailable.`;
  return (
    <DailyDecifrGame account={account} puzzle={puzzle} progress={progress} stats={stats}>
      <DecifrUnavailable message={message} loading={status === "loading"} isArchive={date < today} />
    </DailyDecifrGame>
  );
}

function DecifrUnavailable({ message, loading, isArchive }: { message: string; loading?: boolean; isArchive?: boolean }) {
  return (
    <div className="six-letter-unavailable">
      <h1>Decifr</h1>
      <p role={loading ? "status" : undefined}>{message}</p>
      {isArchive ? <Link to="/archive?game=decifr">Back to archive</Link> : <Link to="/">Back to Intervls</Link>}
    </div>
  );
}

function DailyDecifrGame({ account, puzzle, progress, stats, children }: {
  account?: string;
  puzzle: DecifrPuzzle | null;
  progress: DecifrProgress | null;
  stats: ReturnType<typeof buildDecifrStats>;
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
      const submission = saveDecifrProgress(account, date, next.guesses.map((guess) => guess.word));
      if (account) void syncDecifrProgress(account, date, submission).catch(() => undefined);
    }
  }, [account, date]);

  const game = puzzle && round ? { round, dispatch, animateWin: played !== null } : undefined;
  return <SixLetterPageLayout dailyReleaseDate={date} game={game} stats={stats}>{children}</SixLetterPageLayout>;
}
