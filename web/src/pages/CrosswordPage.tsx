import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useActivePlayTime } from "../features/timing/useActivePlayTime";
import { Footer } from "../components/Footer";
import { InfoTooltip } from "../components/InfoTooltip";
import { GameActionButton } from "../components/GameActionButton";
import { GameConfirmationDialog } from "../components/GameConfirmationDialog";
import { GameGiveUpDialog } from "../components/GameGiveUpDialog";
import { GameMenu } from "../features/backword/components/GameMenu";
import { isCompletedOnReleaseDate, isLocalDateString, localDateString } from "../features/backword/date";
import {
  activeClue,
  adjacentClue,
  crosswordElapsedSeconds,
  crosswordScore,
  debugFillAllButOne,
  deleteLetter,
  deriveCrosswordStats,
  enterLetter,
  firstWhiteSelection,
  giveUp,
  navigateToClue,
  selectCell,
  toggleDirection,
  hintConfirmationMessage,
  toggleHint
} from "../features/crossword/engine";
import { CrosswordConfigurationError, createCrosswordRepository } from "../features/crossword/repository";
import { createCrosswordStorage } from "../features/crossword/storage";
import type { CrosswordClue, CrosswordProgress, CrosswordPuzzle, CrosswordSelection } from "../features/crossword/types";
import { useWideCrosswordViewport } from "../features/crossword/useWideCrosswordViewport";
import { CrosswordClueList } from "../features/crossword/components/CrosswordClueList";
import { CrosswordCompletion } from "../features/crossword/components/CrosswordCompletion";
import { CrosswordGrid } from "../features/crossword/components/CrosswordGrid";
import { CrosswordPlayLayout } from "../features/crossword/components/CrosswordPlayLayout";
import { CrosswordInstructions } from "../features/crossword/components/CrosswordInstructions";
import { CrosswordKeyboard } from "../features/crossword/components/CrosswordKeyboard";
import { CrosswordStats } from "../features/crossword/components/CrosswordStats";
import { useAuth } from "../features/auth/AuthProvider";
import { crosswordCloudRecord, queueAndDebounce } from "../features/sync/progressSync";
import { useGameProgressRefresh } from "../features/sync/useGameProgressRefresh";
import { useAnalytics } from "../features/analytics/AnalyticsProvider";
import { contentLoadFailed, gameCompleted, gameStarted } from "../features/analytics/events";
import { loadLocalProfileRecords } from "../features/profile/profileRecords";
import { buildPlayerProfileRating } from "../features/profile/profileRating";
import { PuzzleResultShare } from "../features/share/PuzzleResultShare";
import { buildCrosswordShareResult } from "../features/share/puzzleResult";

type Sheet = "clues" | "completion" | "instructions" | "stats" | "giveUp" | "hint" | null;

export function CrosswordPage() {
  const { date: routeDate } = useParams<{ date?: string }>();
  const archiveDate = isLocalDateString(routeDate) ? routeDate : null;
  const { user } = useAuth();
  return <CrosswordGame archiveDate={archiveDate} key={`${user?.id ?? "guest"}:${archiveDate ?? "today"}`} />;
}

function CrosswordGame({ archiveDate }: { archiveDate: string | null }) {
  const { entitlement, user } = useAuth();
  const { track } = useAnalytics();
  const storage = useMemo(() => createCrosswordStorage(window.localStorage, {
    userId: user?.id,
    onProgressSaved: (progress) => {
      if (user) queueAndDebounce(user.id, crosswordCloudRecord(progress));
    }
  }), [user?.id]);
  const [date, setDate] = useState(() => archiveDate ?? localDateString());
  const [puzzle, setPuzzle] = useState<CrosswordPuzzle | null>(() => storage.loadCachedPuzzle(date));
  const [progress, setProgress] = useState<CrosswordProgress | null>(() => puzzle ? storage.loadProgress(puzzle) : null);
  const [selection, setSelection] = useState<CrosswordSelection | null>(() => puzzle ? firstWhiteSelection(puzzle) : null);
  const [settings, setSettings] = useState(() => storage.loadSettings());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [loading, setLoading] = useState(() => !puzzle);
  const showPlayLayout = !loading && puzzle !== null && progress !== null && selection !== null;
  const wideViewport = useWideCrosswordViewport();
  const showClueSidebar = showPlayLayout && wideViewport;
  useEffect(() => {
    if (showClueSidebar && sheet === "clues") setSheet(null);
  }, [showClueSidebar, sheet]);
  const [error, setError] = useState("");
  const [usingCache, setUsingCache] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [clueDragStart, setClueDragStart] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showInstructionsTip, setShowInstructionsTip] = useState(false);
  const skipClueToggle = useRef(false);
  const completionPresentedForDate = useRef<string | null>(null);

  const shownPuzzleId = useRef(puzzle?.id);
  const loadGeneration = useRef(0);
  const loadPuzzle = useCallback(async (requestedDate: string) => {
    const generation = ++loadGeneration.current;
    const cached = storage.loadCachedPuzzle(requestedDate);
    const showPuzzle = (next: CrosswordPuzzle) => {
      setPuzzle(next);
      if (shownPuzzleId.current === next.id) return;
      shownPuzzleId.current = next.id;
      setProgress(storage.loadProgress(next));
      setSelection(firstWhiteSelection(next));
    };
    if (cached) showPuzzle(cached);
    else {
      setPuzzle(null);
      shownPuzzleId.current = undefined;
    }
    setLoading(!cached);
    setError("");
    setUsingCache(false);
    try {
      const fetched = await createCrosswordRepository().getByDate(requestedDate);
      if (generation !== loadGeneration.current) return;
      storage.cachePuzzle(fetched);
      showPuzzle(fetched);
    } catch (loadError) {
      if (generation !== loadGeneration.current) return;
      if (cached) {
        setUsingCache(true);
      } else {
        setPuzzle(null);
        setProgress(null);
        setSelection(null);
        setError(loadError instanceof CrosswordConfigurationError
          ? loadError.message
          : "Today's crossword could not be loaded. Check your connection and try again.");
        track(contentLoadFailed("daily_crossword", loadError instanceof CrosswordConfigurationError ? "configuration" : "network"));
      }
    } finally {
      if (generation === loadGeneration.current) setLoading(false);
    }
  }, [storage, track]);

  useEffect(() => {
    void loadPuzzle(date);
    return () => { loadGeneration.current++; };
  }, [date, loadPuzzle]);

  const { markEdited, syncError } = useGameProgressRefresh(user?.id, "daily_crossword", puzzle?.date === date ? puzzle.id : undefined, () => {
    if (puzzle) setProgress(storage.loadProgress(puzzle));
  });

  useEffect(() => {
    if (archiveDate) return;
    const timer = window.setInterval(() => {
      const currentDate = localDateString();
      if (currentDate !== date) {
        setDate(currentDate);
        setSheet(null);
        setShowHint(false);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [archiveDate, date]);

  useEffect(() => {
    if (loading || !progress?.completedAt || completionPresentedForDate.current === progress.date) return;
    completionPresentedForDate.current = progress.date;
    setSheet("completion");
  }, [loading, progress?.completedAt, progress?.date]);

  useEffect(() => {
    if (loading || !puzzle || archiveDate || progress?.completedAt || settings.hasSeenOnboarding) return;
    setShowInstructionsTip(true);
    const updated = { ...settings, hasSeenOnboarding: true };
    storage.saveSettings(updated);
    setSettings(updated);
  }, [archiveDate, loading, puzzle, settings, storage]);

  const currentClue = puzzle && selection ? activeClue(puzzle, selection) : null;
  const hintRevealed = !!currentClue && !!progress?.hintedClueIds.includes(currentClue.id);
  const stats = useMemo(() => deriveCrosswordStats(storage.loadAllProgress()), [progress, storage]);
  const rating = useMemo(
    () => buildPlayerProfileRating(loadLocalProfileRecords(user?.id), entitlement?.isPro === true),
    [entitlement?.isPro, progress, user?.id]
  );

  const { measure } = useActivePlayTime(progress, puzzle?.id,
    !loading && !error && puzzle?.date === date && sheet === null && !isMenuOpen,
    (next, previous) => {
      storage.saveProgress(next);
      setProgress((current) => current === previous ? next : current);
    });
  const persist = useCallback((updated: CrosswordProgress, updatedSelection: CrosswordSelection) => {
    const timing = measure(progress ?? updated);
    const next = { ...updated, activePlayMilliseconds: timing.progress.activePlayMilliseconds };
    timing.commit(next);
    markEdited();
    storage.saveProgress(next);
    setProgress(next);
    setSelection(updatedSelection);
    return next;
  }, [markEdited, measure, progress, storage]);

  const handleLetter = useCallback((letter: string) => {
    if (!puzzle || !progress || !selection) return;
    const result = enterLetter(progress, puzzle, selection, letter, settings.correctHighlight);
    const updated = persist(result.progress, result.selection);
    const startedBefore = progress.entries.flat().some((entry) => entry !== null);
    const startedAfter = result.progress.entries.flat().some((entry) => entry !== null);
    if (!startedBefore && startedAfter) {
      track(gameStarted("daily_crossword"));
    }
    if (progress.completedAt === null && result.progress.completedAt !== null) {
      completionPresentedForDate.current = result.progress.date;
      track(gameCompleted("daily_crossword", "solved", {
        releaseDay: isCompletedOnReleaseDate(result.progress.date, result.progress.completedAt),
        score: result.progress.releaseDateScore,
        durationSeconds: crosswordElapsedSeconds(updated)
      }));
      window.setTimeout(() => setSheet("completion"), 180);
    }
  }, [persist, progress, puzzle, selection, settings.correctHighlight, track]);

  const handleDelete = useCallback(() => {
    if (!puzzle || !progress || !selection) return;
    const result = deleteLetter(progress, puzzle, selection, settings.correctHighlight);
    persist(result.progress, result.selection);
  }, [persist, progress, puzzle, selection, settings.correctHighlight]);

  const moveClue = useCallback((step: 1 | -1) => {
    if (!puzzle || !progress || !selection) return;
    const clue = adjacentClue(puzzle, selection, step);
    if (clue) {
      setSelection(navigateToClue(progress, clue));
      setShowHint(false);
    }
  }, [progress, puzzle, selection]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (sheet || isMenuOpen || event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        handleLetter(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        handleDelete();
      } else if (event.key === "Enter") {
        event.preventDefault();
        moveClue(1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleDelete, handleLetter, isMenuOpen, moveClue, sheet]);

  function closeInstructions() {
    const updated = { ...settings, hasSeenOnboarding: true };
    storage.saveSettings(updated);
    setSettings(updated);
    setSheet(null);
  }

  function changeCorrectHighlight(correctHighlight: boolean) {
    const updated = { ...settings, correctHighlight };
    storage.saveSettings(updated);
    setSettings(updated);
  }

  function selectClue(clue: CrosswordClue) {
    if (!progress) return;
    setSelection(navigateToClue(progress, clue));
    setShowHint(false);
    setSheet(null);
  }

  function handleClueSwipe(endX: number) {
    if (clueDragStart === null) return;
    const delta = endX - clueDragStart;
    if (delta > 50) {
      skipClueToggle.current = true;
      moveClue(-1);
    }
    if (delta < -50) {
      skipClueToggle.current = true;
      moveClue(1);
    }
    setClueDragStart(null);
  }

  const liveScore = puzzle && progress ? progress.gaveUpAt ? progress.gaveUpScore ?? progress.releaseDateScore
    : crosswordScore(progress.completedClueIds.length, puzzle.clues.length, progress.hintsUsed) : 0;
  const giveUpScore = progress ? archiveDate && archiveDate !== localDateString() ? progress.releaseDateScore : liveScore : 0;

  function confirmGiveUp() {
    if (!puzzle || !progress || !selection || progress.completedAt) return;
    const updated = persist(giveUp(progress, puzzle), selection); setShowHint(false); setShowInstructionsTip(false);
    completionPresentedForDate.current = updated.date;
    track(gameCompleted("daily_crossword", "gave_up", {
      releaseDay: isCompletedOnReleaseDate(updated.date, updated.completedAt), score: updated.releaseDateScore,
      durationSeconds: crosswordElapsedSeconds(updated) }));
    setSheet("completion");
  }
  const clueText = showHint && currentClue ? currentClue.hint : currentClue?.text;
  const debugFill = import.meta.env.DEV && isMenuOpen && showPlayLayout && puzzle.date === date
    ? debugFillAllButOne(progress, puzzle)
    : null;
  const shareResult = puzzle && progress?.completedAt
    ? buildCrosswordShareResult({ progress, puzzle, stats, kind: "daily", rating })
    : null;

  return (
    <div className="bw-page cw-page">
      <div className="bw-shell">
        <header className="bw-game-header bw-game-header--offset">
          <GameMenu
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onOpen={() => setIsMenuOpen(true)}
            onFillAllButOneAnswer={debugFill ? () => {
              persist(debugFill.progress, debugFill.selection);
              setShowHint(false);
              setShowInstructionsTip(false);
            } : undefined}
          />
          <h1 className="cw-header-title">QUICK CROSSWORD</h1>
          <nav aria-label="Crossword actions" className="bw-game-actions--top">
            {!loading && puzzle && progress && !progress.completedAt ? <GameActionButton action="give-up" onClick={() => {
              setShowInstructionsTip(false); setSheet("giveUp");
            }} /> : null}
            <GameActionButton action="crossword-hint" data-revealed={hintRevealed} aria-description={hintRevealed ? "Hint already revealed for this clue" : undefined} aria-label={showHint ? "Show clue" : "Show hint"} disabled={!currentClue || progress?.completedAt !== null} label={showHint ? "Clue" : "Hint"} onClick={() => {
              if (!puzzle || !progress || !currentClue || !selection) return;
              if (hintRevealed) setShowHint((visible) => !visible);
              else setSheet("hint");
            }} />
            {!showClueSidebar && puzzle && progress ? (
              <GameActionButton action="clues" onClick={() => setSheet("clues")} />
            ) : null}
            <GameActionButton action="stats" aria-label="Crossword stats" onClick={() => setSheet("stats")} />
            <span className="bw-info-tip-anchor">
              <GameActionButton
                action="rules"
                aria-describedby={showInstructionsTip ? "cw-onboarding-info-tip" : undefined}
                onClick={() => {
                  setShowInstructionsTip(false);
                  setSheet("instructions");
                }}
              />
              {showInstructionsTip ? (
                <InfoTooltip
                  description="Tap the info icon at any time to view game instructions"
                  id="cw-onboarding-info-tip"
                  onDismiss={() => setShowInstructionsTip(false)}
                />
              ) : null}
            </span>
          </nav>
        </header>
        {loading ? <StatusPanel title="Loading today’s crossword…" /> : null}
        {!loading && error ? <StatusPanel title={error}><button className="bw-primary-button" onClick={() => void loadPuzzle(date)} type="button">Try again</button></StatusPanel> : null}
        {showPlayLayout ? (
          <main className="bw-game-main cw-game-main">
            {usingCache ? <p className="bw-offline-note">Playing saved crossword offline</p> : null}
            {syncError ? <p className="bw-offline-note">{syncError}</p> : null}
            <p className="cw-puzzle-issue">#{puzzle.puzzleNumber}</p>
            <CrosswordPlayLayout showClueSidebar={showClueSidebar} activeClueId={currentClue?.id ?? null} onSelect={selectClue} progress={progress} puzzle={puzzle}>
              <button
                aria-label={`Current clue ${currentClue?.number ?? ""} ${currentClue?.direction ?? ""}: ${clueText ?? ""}`}
                className="cw-clue-bar"
                onClick={() => {
                  if (skipClueToggle.current) {
                    skipClueToggle.current = false;
                    return;
                  }
                  setSelection((current) => current ? toggleDirection(puzzle, current) : current);
                  setShowHint(false);
                }}
                onPointerDown={(event) => setClueDragStart(event.clientX)}
                onPointerUp={(event) => handleClueSwipe(event.clientX)}
                type="button"
              >
                <span>{currentClue ? `${currentClue.number}${currentClue.direction === "across" ? "A" : "D"}` : ""}</span>
                <strong>{clueText}</strong>
              </button>
              <CrosswordGrid activeClue={currentClue} correctHighlight={settings.correctHighlight} onSelect={(row, col) => { setSelection((current) => current ? selectCell(puzzle, current, row, col) : current); setShowHint(false); }} progress={progress} puzzle={puzzle} selection={selection} />
              <footer className="bw-game-controls cw-game-controls">
                <div aria-label={`${stats.rollingScore} of 70 crossword points`} className="bw-game-score bw-game-score--keyboard-width"><span style={{ clipPath: `inset(0 ${100 - Math.max(1, (stats.rollingScore / 70) * 100)}% 0 0)` }} /></div>
                <p className="cw-score-label">Today: {liveScore}/5</p>
                <CrosswordKeyboard disabled={progress.completedAt !== null} onDelete={handleDelete} onLetter={handleLetter} />
              </footer>
            </CrosswordPlayLayout>
            {shareResult && sheet === null ? <PuzzleResultShare compact result={shareResult} showPreview={false} /> : null}
          </main>
        ) : null}
      </div>
      <Footer />
      {sheet === "instructions" ? <CrosswordInstructions onClose={closeInstructions} onCorrectHighlightChange={changeCorrectHighlight} settings={settings} /> : null}
      {sheet === "clues" && puzzle && progress ? <CrosswordClueList activeClueId={currentClue?.id ?? null} onClose={() => setSheet(null)} onSelect={selectClue} progress={progress} puzzle={puzzle} /> : null}
      {sheet === "stats" ? <CrosswordStats onClose={() => setSheet(null)} stats={stats} /> : null}
      {sheet === "hint" && puzzle && progress && currentClue && selection ? <GameConfirmationDialog
        game="daily_crossword" kind="crosswordHint" description={hintConfirmationMessage(progress.hintsUsed)}
        onClose={() => setSheet(null)} onConfirm={() => {
          persist(toggleHint(progress, puzzle, currentClue, new Date(), "daily"), selection);
          setShowHint(true);
          setSheet(null);
        }}
      /> : null}
      {sheet === "giveUp" ? <GameGiveUpDialog game="daily_crossword" onClose={() => setSheet(null)} onConfirm={confirmGiveUp}
        description={`This reveals every answer and ends your attempt. You keep ${giveUpScore} of 5 points earned before giving up. You cannot continue this attempt after revealing the grid.`} /> : null}
      {sheet === "completion" && puzzle && progress ? <CrosswordCompletion dailyReleaseDate={archiveDate ? undefined : puzzle.date} onClose={() => setSheet(null)} progress={progress} puzzle={puzzle} rating={rating} stats={stats} /> : null}
    </div>
  );
}

function StatusPanel({ title, children }: { title: string; children?: React.ReactNode }) {
  return <main className="bw-status-panel"><p>{title}</p>{children}</main>;
}
