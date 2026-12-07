import { GameActionButton } from "../components/GameActionButton";
import { useActivePlayTime } from "../features/timing/useActivePlayTime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { TimedGameStartCard } from "../components/TimedGameStartCard";
import { Footer } from "../components/Footer";
import { GameConfirmationDialog } from "../components/GameConfirmationDialog";
import { GameGiveUpDialog } from "../components/GameGiveUpDialog";
import { GameSubmitButton } from "../components/GameSubmitButton";
import { useAuth } from "../features/auth/AuthProvider";
import { ProAccessRedirect } from "../features/pro/ProAccessRedirect";
import { isCompletedOnReleaseDate, isLocalDateString, localDateString } from "../features/backword/date";
import { BackwordKeyboard } from "../features/backword/components/BackwordKeyboard";
import { GameMenu } from "../features/backword/components/GameMenu";
import { createMidwordRepository } from "../features/midword/repository";
import { createMidwordStorage } from "../features/midword/storage";
import { canRevealHint, hintedPrefix, hintPenaltySeconds, revealHint, midwordStats, submitGuess, startProgress, elapsedSeconds, formatTime, giveUp, emptyProgress, type MidwordPuzzle } from "../features/midword/engine";
import { validMidwordGuesses } from "../features/midword/validGuesses";
import { MidwordBoard } from "../features/midword/MidwordBoard";
import { MidwordDialog } from "../features/midword/MidwordDialog";
import { midwordCloudRecord, queueAndDebounce } from "../features/sync/progressSync";
import { useGameProgressRefresh } from "../features/sync/useGameProgressRefresh";
import { useAnalytics } from "../features/analytics/AnalyticsProvider";
import { contentLoadFailed, gameCompleted, gameStarted } from "../features/analytics/events";
import { buildPlayerProfileRating } from "../features/profile/profileRating";
import { loadLocalProfileRecords } from "../features/profile/profileRecords";
import { buildMidwordShareResult } from "../features/share/puzzleResult";
import { PuzzleResultShare } from "../features/share/PuzzleResultShare";

export function MidwordPage() {
  const { date: routeDate } = useParams<{ date?: string }>();
  const { ready, user, entitlement, entitlementReady } = useAuth();
  const [today, setToday] = useState(localDateString);
  useEffect(() => {
    const refreshDate = () => setToday(localDateString());
    const timer = window.setInterval(refreshDate, 1000);
    window.addEventListener("focus", refreshDate);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refreshDate); };
  }, []);
  const date = routeDate ?? today;
  if (!ready || (user && !entitlementReady && date < today)) return <MidwordGame accessReady={false} date={date} key={`pending:${date}`} />;
  if (routeDate && !isLocalDateString(routeDate)) return <main className="midword-page"><p>Invalid Midword date.</p><Link to="/midword">Today’s Midword</Link></main>;
  if (date > today) return <main className="midword-page"><p>This Midword has not been released yet.</p><Link to="/midword">Today’s Midword</Link></main>;
  if (date < today && !entitlement?.isPro) return <ProAccessRedirect feature="archive" returnTo={`/midword/${date}`} />;
  return <MidwordGame date={date} dailyReleaseDate={routeDate ? undefined : date} key={`${user?.id ?? "guest"}:${date}`} />;
}

function MidwordGame({ date, accessReady = true, dailyReleaseDate }: { date: string; accessReady?: boolean; dailyReleaseDate?: string }) {
  const { user, entitlement } = useAuth();
  const { track } = useAnalytics();
  const storage = useMemo(() => createMidwordStorage(window.localStorage, { userId: user?.id,
    onProgressSaved: (progress) => { if (user) queueAndDebounce(user.id, midwordCloudRecord(progress)); }
  }), [user?.id]);
  const [puzzle, setPuzzle] = useState<MidwordPuzzle | null>(() => accessReady ? storage.loadCachedPuzzle(date) : null);
  const [progress, setProgress] = useState(() => accessReady ? storage.loadProgress(date) : emptyProgress(date));
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<{ message: string } | null>(null);
  const [inputError, setInputError] = useState(false);
  const message = feedback?.message ?? "";
  const [loading, setLoading] = useState(() => !puzzle);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sheet, setSheet] = useState<"instructions" | "stats" | "completion" | "hint" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(new Date());
  const completionPresented = useRef(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  useEffect(() => {
    setInputError(feedback !== null);
    if (!feedback) return;
    const shakeTimer = window.setTimeout(() => setInputError(false), 500);
    const messageTimer = window.setTimeout(() => setFeedback(null), 3_000);
    return () => {
      window.clearTimeout(shakeTimer);
      window.clearTimeout(messageTimer);
    };
  }, [feedback]);

  useEffect(() => {
    if (!accessReady) return;
    let active = true;
    setError(""); setOffline(false);
    void (async () => {
      try {
        const next = await createMidwordRepository().getByDate(date);
        if (active) { storage.cachePuzzle(next); setPuzzle(next); }
      } catch (cause) {
        if (!active) return;
        const cached = storage.loadCachedPuzzle(date);
        if (cached) { setPuzzle(cached); setOffline(true); }
        else {
          setError("Midword could not be loaded. Check your connection and try again.");
          track(contentLoadFailed("midword", cause instanceof Error && cause.message.includes("configuration") ? "configuration" : "network"));
        }
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [accessReady, date, retry, storage, track]);

  const { markEdited, syncError } = useGameProgressRefresh(user?.id, "midword", accessReady ? date : undefined, () => {
    setProgress(storage.loadProgress(date));
  });

  useEffect(() => {
    if (loading || !puzzle || !progress.completedAt || completionPresented.current) return;
    completionPresented.current = true; setInput(""); setFeedback(null); setSheet("completion");
  }, [loading, progress.completedAt, puzzle]);
  useEffect(() => {
    if (sheet !== "completion" && (!progress.startedAt || progress.completedAt)) return;
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [sheet, progress.startedAt, progress.completedAt]);

  const history = useMemo(() => storage.loadAllProgress(), [progress, storage]);
  const stats = useMemo(() => midwordStats(history, now), [history, now]);
  const rating = useMemo(() => buildPlayerProfileRating(loadLocalProfileRecords(user?.id), entitlement?.isPro === true), [progress, user?.id, entitlement?.isPro]);
  const shareResult = puzzle && progress.completedAt ? buildMidwordShareResult({ puzzle, progress, stats, rating }) : null;
  const showsStart = !error && !progress.startedAt && !progress.completedAt;
  const prefix = puzzle ? hintedPrefix(progress, puzzle) : "";
  const canHint = !!puzzle && canRevealHint(progress, puzzle);
  const penalty = hintPenaltySeconds(progress);
  const canSubmit = !!puzzle && !!progress.startedAt && !progress.completedAt && prefix.length + input.length === puzzle.answer.length;
  const { measure, read } = useActivePlayTime(progress, puzzle?.id,
    accessReady && !loading && !error && !!progress.startedAt && sheet === null && !menuOpen && !confirmGiveUp,
    (next, previous) => {
      storage.saveProgress(next);
      setProgress((current) => current === previous ? next : current);
    });

  const begin = () => {
    if (!accessReady || !puzzle) return;
    if (progress.startedAt || progress.completedAt) return;
    const next = { ...startProgress(progress), activePlayMilliseconds: 0 };
    markEdited();
    storage.saveProgress(next); setProgress(next); setNow(new Date()); track(gameStarted("midword"));
  };
  const abandon = () => {
    const timing = measure(progress);
    const next = giveUp(timing.progress);
    if (next === timing.progress) return;
    timing.commit(next);
    markEdited();
    storage.saveProgress(next); setProgress(next); setConfirmGiveUp(false);
    track(gameCompleted("midword", "failed", { releaseDay: isCompletedOnReleaseDate(date, next.completedAt), score: 0, durationSeconds: next.elapsedSecondsAtCompletion ?? null }));
  };
  const confirmHint = () => {
    setSheet(null);
    if (!puzzle) return;
    const timing = measure(progress);
    const next = revealHint(timing.progress, puzzle);
    if (next === timing.progress) return;
    timing.commit(next);
    markEdited();
    storage.saveProgress(next);
    setProgress(next);
    setInput("");
    setFeedback(null);
  };
  const enterLetter = useCallback((letter: string) => {
    if (!puzzle || !progress.startedAt || progress.completedAt || !/^[a-z]$/i.test(letter)) return;
    markEdited();
    setInput((current) => (current + letter.toUpperCase()).slice(0, puzzle.answer.length - prefix.length)); setFeedback(null);
  }, [markEdited, prefix.length, progress.startedAt, progress.completedAt, puzzle]);
  const deleteLetter = useCallback(() => {
    if (progress.startedAt && !progress.completedAt) { setInput((current) => current.slice(0, -1)); setFeedback(null); }
  }, [progress.startedAt, progress.completedAt]);
  const submit = useCallback(() => {
    if (!puzzle) return;
    const timing = measure(progress);
    const result = submitGuess(timing.progress, puzzle, prefix + input, (word) => validMidwordGuesses.has(word));
    if (result.message) { setFeedback({ message: result.message }); navigator.vibrate?.([30, 50, 80]); }
    if (result.progress === timing.progress) return;
    timing.commit(result.progress);
    markEdited();
    storage.saveProgress(result.progress); setProgress(result.progress); setInput(""); setFeedback(null);

    if (result.progress.completedAt) track(gameCompleted("midword", result.progress.outcome === "won" ? "won" : "failed", {
      releaseDay: isCompletedOnReleaseDate(date, result.progress.completedAt), score: result.progress.releaseDateScore, durationSeconds: result.progress.elapsedSecondsAtCompletion ?? null
    }));
  }, [date, input, markEdited, measure, prefix, progress, puzzle, storage, track]);
  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (sheet || menuOpen || confirmGiveUp || loading || event.ctrlKey || event.metaKey || event.altKey
        || (event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)))) return;
      if (/^[a-z]$/i.test(event.key)) { event.preventDefault(); enterLetter(event.key); }
      else if (event.key === "Backspace") { event.preventDefault(); deleteLetter(); }
      else if (event.key === "Enter") { event.preventDefault(); submit(); }
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [deleteLetter, enterLetter, loading, menuOpen, confirmGiveUp, sheet, submit]);

  const hasGameControls = !loading && !!puzzle && !!(progress.startedAt || progress.completedAt);

  return <div className={`bw-page midword-page${hasGameControls ? " midword-page--game" : ""}`}>
    <div className="bw-shell midword-shell">
      <header className="bw-game-header bw-game-header--offset midword-header">
        <GameMenu isOpen={menuOpen} onOpen={() => setMenuOpen(true)} onClose={() => setMenuOpen(false)} />
        {hasGameControls ? <nav aria-label="Midword actions" className="bw-game-actions--top bw-game-actions--logo-header">
          {!progress.completedAt ? <GameActionButton action="give-up" onClick={() => setConfirmGiveUp(true)} /> : null}
          {canHint ? <GameActionButton action="hint" onClick={() => setSheet("hint")} /> : null}
          <GameActionButton action="stats" aria-label="Midword stats" onClick={() => setSheet("stats")} />
          <GameActionButton action="rules" onClick={() => setSheet("instructions")} />
        </nav> : null}
        <h1 className="bw-logo-lockup bw-logo-lockup--large"><img alt="Midword" className="bw-logo bw-logo--large" src="/brand/midword-logo.png" /></h1>
        <p className="midword-issue">{puzzle ? `Puzzle #${puzzle.puzzleNumber}` : "\u00a0"}</p>
      </header>
      <main className={`midword-main${showsStart ? " timed-game-start-layout" : ""}`}>
        {showsStart ? <TimedGameStartCard game="midword" loading={!accessReady || !puzzle}
          headings={["Find the connection.", "Complete both words."]}
          explanation="Find the missing middle word that ends the top word and starts the bottom word. Your clock starts when you press Start and pauses when you leave the game. Solve in under 30 seconds for five points."
          detail={`${puzzle ? `${puzzle.answer.length} letters · ` : ""}unlimited guesses · no time limit`} onStart={begin} /> : null}
        {error ? <div role="alert"><p>{error}</p><button className="bw-primary-button" onClick={() => { setError(""); setRetry((value) => value + 1); }} type="button">Try again</button></div>
          : puzzle ? <>
            {!showsStart ? <>
              <p className="midword-timer" role="timer" aria-label="Elapsed time">{formatTime(progress.completedAt ? progress.elapsedSecondsAtCompletion : elapsedSeconds(read(progress), now))}</p>
              {penalty > 0 ? <p className="midword-hint-penalty">+{penalty} sec hint penalty</p> : null}
            </> : null}
            {offline ? <p className="midword-note">Playing saved game offline</p> : null}
            {syncError ? <p className="midword-note">{syncError}</p> : null}
            {!showsStart ? <MidwordBoard input={prefix + input} inputError={inputError} message={message} progress={progress} puzzle={puzzle} /> : null}
            {shareResult && sheet === null ? <div className="midword-game-actions"><PuzzleResultShare compact result={shareResult} showPreview={false} /></div> : null}
          </> : null}
      </main>
      {hasGameControls ? <footer className="bw-game-controls bw-game-controls--fade midword-controls">
        <div aria-label={`${stats.rollingScore} of 70 Midword points`} className="bw-game-score bw-game-score--keyboard-width"><span style={{ clipPath: `inset(0 ${100 - Math.max(1, (stats.rollingScore / 70) * 100)}% 0 0)` }} /></div>
        <GameSubmitButton onSubmit={submit} visible={canSubmit} />
        <BackwordKeyboard ariaLabel="Midword keyboard" disabled={Boolean(progress.completedAt)} onDelete={deleteLetter} onLetter={enterLetter} />
      </footer> : null}
    </div>
    <Footer />
    {confirmGiveUp ? <GameGiveUpDialog game="midword" onClose={() => setConfirmGiveUp(false)} onConfirm={abandon} /> : null}
    {sheet === "hint" ? <GameConfirmationDialog description="The next correct letter will lock in place. This adds 30 seconds to your scoring time."
      game="midword" kind="hint" onClose={() => setSheet(null)} onConfirm={confirmHint} />
      : sheet ? <MidwordDialog dailyReleaseDate={dailyReleaseDate} kind={sheet} now={now} onClose={() => setSheet(null)} progress={progress} puzzle={puzzle} shareResult={shareResult} stats={stats} /> : null}
  </div>;
}
