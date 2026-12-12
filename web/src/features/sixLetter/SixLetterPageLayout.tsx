import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Footer } from "../../components/Footer";
import { GameActionButton } from "../../components/GameActionButton";
import { GameMasthead } from "../../components/GameMasthead";
import { BackwordStats } from "../backword/components/BackwordStats";
import type { BackwordStats as GuessGameStats } from "../backword/types";
import type { PuzzleShareResult } from "../share/puzzleResult";
import { SixLetterCompletion } from "./SixLetterCompletion";
import { SixLetterGame } from "./SixLetterGame";
import { SixLetterInstructions } from "./SixLetterInstructions";
import { attemptLimit, type Action, type Round } from "./round";
import { winRevealDurationMs } from "./winReveal";

const completionPauseMs = 220;

type SixLetterPageLayoutProps = {
  game?: { round: Round; dispatch: (action: Action) => void; animateWin: boolean };
  stats?: GuessGameStats;
  dailyReleaseDate?: string;
  issueNumber?: number | null;
  shareResult?: PuzzleShareResult | null;
  children?: ReactNode;
};

export function SixLetterPageLayout({ game, stats, dailyReleaseDate, issueNumber, shareResult, children }: SixLetterPageLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [revealFinished, setRevealFinished] = useState(false);
  const [completionDismissed, setCompletionDismissed] = useState(false);
  const instructionsTrigger = useRef<HTMLButtonElement>(null);
  const statsTrigger = useRef<HTMLButtonElement>(null);
  const statsWasOpen = useRef(false);
  const round = game?.round;
  const finished = round !== undefined && round.status !== "playing";
  const celebrating = game?.animateWin === true && round?.status === "won" && !revealFinished;
  const showCompletion = finished && !celebrating && !completionDismissed && !menuOpen && !showInstructions && !showStats;
  const modalOpen = showInstructions || showCompletion || showStats;
  const inputBlocked = menuOpen || modalOpen;
  const closeCompletion = useCallback(() => setCompletionDismissed(true), []);
  const closeStats = useCallback(() => setShowStats(false), []);

  function advancePracticeRound() {
    setRevealFinished(false);
    setCompletionDismissed(false);
    game?.dispatch({ type: "next" });
  }

  const nextPuzzle = finished && round.answerIndex !== null ? advancePracticeRound : undefined;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Decifr | Intervls";
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    if (!showInstructions) instructionsTrigger.current?.focus();
  }, [showInstructions]);

  useEffect(() => {
    if (completionDismissed) statsTrigger.current?.focus({ preventScroll: true });
  }, [completionDismissed]);

  useEffect(() => {
    if (!showStats && statsWasOpen.current && !showCompletion) statsTrigger.current?.focus({ preventScroll: true });
    statsWasOpen.current = showStats;
  }, [showStats, showCompletion]);

  useEffect(() => {
    if (!celebrating) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (reducedMotion?.matches) {
      setRevealFinished(true);
      return;
    }

    const timer = window.setTimeout(() => setRevealFinished(true), winRevealDurationMs + completionPauseMs);
    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) setRevealFinished(true);
    }
    reducedMotion?.addEventListener?.("change", onMotionChange);
    return () => {
      window.clearTimeout(timer);
      reducedMotion?.removeEventListener?.("change", onMotionChange);
    };
  }, [celebrating]);

  return (
    <div className="bw-page six-letter-page font-sans">
      <div className="bw-shell six-letter-shell">
        <GameMasthead actionsLabel={game ? "Decifr actions" : undefined} inert={modalOpen}
          menu={{ isOpen: menuOpen, onClose: () => setMenuOpen(false), onOpen: () => setMenuOpen(true) }}>
          {!celebrating && (finished || stats) ? <GameActionButton action="stats" aria-haspopup="dialog" aria-label="Decifr stats"
            onClick={() => finished ? setCompletionDismissed(false) : setShowStats(true)} ref={statsTrigger} /> : null}
          <GameActionButton action="rules" aria-haspopup="dialog" onClick={(event) => {
            instructionsTrigger.current = event.currentTarget;
            setShowInstructions(true);
          }} />
        </GameMasthead>
        <main className="six-letter-main" inert={inputBlocked}>
          {game ? <SixLetterGame celebrating={celebrating} dispatch={game.dispatch} inputBlocked={inputBlocked}
            onNextPuzzle={completionDismissed ? nextPuzzle : undefined} round={game.round} /> : children}
        </main>
        {showInstructions ? <SixLetterInstructions isPractice={round?.answerIndex != null} onClose={() => setShowInstructions(false)} /> : null}
        {showStats && stats ? <BackwordStats gameName="Decifr" guessLimit={attemptLimit} onClose={closeStats} stats={stats} /> : null}
        {showCompletion && round ? <SixLetterCompletion dailyReleaseDate={dailyReleaseDate} issueNumber={issueNumber} onClose={closeCompletion}
          onNextPuzzle={nextPuzzle} round={round} shareResult={shareResult} stats={stats} /> : null}
      </div>
      <div inert={inputBlocked}><Footer /></div>
    </div>
  );
}
