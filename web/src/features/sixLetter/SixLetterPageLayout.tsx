import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Footer } from "../../components/Footer";
import { GameActionButton } from "../../components/GameActionButton";
import { GameMenu } from "../backword/components/GameMenu";
import { BackwordStats } from "../backword/components/BackwordStats";
import type { BackwordStats as GuessGameStats } from "../backword/types";
import { BrandLogo } from "../brand/BrandLogo";
import { winRevealDurationMs } from "./GuessBoard";
import { SixLetterCompletion } from "./SixLetterCompletion";
import { SixLetterGame } from "./SixLetterGame";
import { SixLetterInstructions } from "./SixLetterInstructions";
import { attemptLimit, type Action, type Round } from "./round";

const completionPauseMs = 220;

type SixLetterPageLayoutProps = {
  game?: { round: Round; dispatch: (action: Action) => void; animateWin: boolean };
  stats?: GuessGameStats;
  dailyReleaseDate?: string;
  children?: ReactNode;
};

export function SixLetterPageLayout({ game, stats, dailyReleaseDate, children }: SixLetterPageLayoutProps) {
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
        <header className="six-letter-masthead" inert={modalOpen}>
          <GameMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} onOpen={() => setMenuOpen(true)} />
          <div className="six-letter-masthead-inner" inert={menuOpen}>
            <Link aria-label="Intervls home" to="/"><BrandLogo /></Link>
            {game ? (
              <div className="six-letter-masthead-actions">
                {!celebrating && (finished || stats) ? <GameActionButton action="stats" aria-haspopup="dialog" aria-label="Decifr stats"
                  onClick={() => finished ? setCompletionDismissed(false) : setShowStats(true)} ref={statsTrigger} /> : null}
                <GameActionButton action="rules" aria-haspopup="dialog" onClick={(event) => {
                  instructionsTrigger.current = event.currentTarget;
                  setShowInstructions(true);
                }} />
              </div>
            ) : null}
          </div>
        </header>
        <main className="six-letter-main" inert={inputBlocked}>
          {game ? <SixLetterGame celebrating={celebrating} dispatch={game.dispatch} inputBlocked={inputBlocked}
            onNextPuzzle={completionDismissed ? nextPuzzle : undefined} round={game.round} /> : children}
        </main>
        {showInstructions ? <SixLetterInstructions isPractice={round?.answerIndex != null} onClose={() => setShowInstructions(false)} /> : null}
        {showStats && stats ? <BackwordStats gameName="Decifr" guessLimit={attemptLimit} onClose={closeStats} stats={stats} /> : null}
        {showCompletion && round ? <SixLetterCompletion dailyReleaseDate={dailyReleaseDate} onClose={closeCompletion} onNextPuzzle={nextPuzzle} round={round} stats={stats} /> : null}
      </div>
      <div inert={inputBlocked}><Footer /></div>
    </div>
  );
}
