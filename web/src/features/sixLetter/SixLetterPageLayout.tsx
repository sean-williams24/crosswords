import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Footer } from "../../components/Footer";
import { GameActionButton } from "../../components/GameActionButton";
import { GameMenu } from "../backword/components/GameMenu";
import { BrandLogo } from "../brand/BrandLogo";
import { winRevealDurationMs } from "./GuessBoard";
import { SixLetterCompletion } from "./SixLetterCompletion";
import { SixLetterGame } from "./SixLetterGame";
import { SixLetterInstructions } from "./SixLetterInstructions";
import type { Action, Round } from "./round";

const completionPauseMs = 220;

type SixLetterPageLayoutProps = {
  game?: { round: Round; dispatch: (action: Action) => void; animateWin: boolean };
  children?: ReactNode;
};

export function SixLetterPageLayout({ game, children }: SixLetterPageLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [revealFinished, setRevealFinished] = useState(false);
  const [completionDismissed, setCompletionDismissed] = useState(false);
  const instructionsTrigger = useRef<HTMLButtonElement>(null);
  const statsTrigger = useRef<HTMLButtonElement>(null);
  const round = game?.round;
  const finished = round !== undefined && round.status !== "playing";
  const celebrating = game?.animateWin === true && round?.status === "won" && !revealFinished;
  const showCompletion = finished && !celebrating && !completionDismissed && !menuOpen && !showInstructions;
  const inputBlocked = menuOpen || showInstructions || showCompletion;
  const closeCompletion = useCallback(() => setCompletionDismissed(true), []);

  function advancePracticeRound() {
    setRevealFinished(false);
    setCompletionDismissed(false);
    game?.dispatch({ type: "next" });
  }

  const nextPuzzle = finished && round.answerIndex !== null ? advancePracticeRound : undefined;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Deduce | Intervls";
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    if (!showInstructions) instructionsTrigger.current?.focus();
  }, [showInstructions]);

  useEffect(() => {
    if (completionDismissed) statsTrigger.current?.focus({ preventScroll: true });
  }, [completionDismissed]);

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
        <header className="six-letter-masthead" inert={showInstructions || showCompletion}>
          <GameMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} onOpen={() => setMenuOpen(true)} />
          <div className="six-letter-masthead-inner" inert={menuOpen}>
            <Link aria-label="Intervls home" to="/"><BrandLogo /></Link>
            {game ? (
              <div className="six-letter-masthead-actions">
                {finished && !celebrating ? <GameActionButton action="stats" aria-haspopup="dialog" aria-label="Deduce stats"
                  onClick={() => setCompletionDismissed(false)} ref={statsTrigger} /> : null}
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
        {showInstructions ? <SixLetterInstructions onClose={() => setShowInstructions(false)} /> : null}
        {showCompletion && round ? <SixLetterCompletion onClose={closeCompletion} onNextPuzzle={nextPuzzle} round={round} /> : null}
      </div>
      <div inert={inputBlocked}><Footer /></div>
    </div>
  );
}
