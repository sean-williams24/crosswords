import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { GameActionButton } from "../../components/GameActionButton";
import { GameInputMessage } from "../../components/GameInputMessage";
import { GameSubmitButton } from "../../components/GameSubmitButton";
import { BackwordKeyboard } from "../backword/components/BackwordKeyboard";
import { BrandLogo } from "../brand/BrandLogo";
import { feedbackLabels, GuessBoard } from "./GuessBoard";
import { SixLetterInstructions } from "./SixLetterInstructions";
import { attemptLimit, keyboardFeedback, roundAnswer, wordLength, type Action, type Round } from "./round";
import { useTheme, type ThemePreference } from "../theme/ThemeProvider";

export function SixLetterGame({ round, dispatch }: { round: Round; dispatch: (action: Action) => void }) {
  const [showInstructions, setShowInstructions] = useState(false);
  const { preference, setPreference } = useTheme();
  const gameContent = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLDivElement>(null);
  const nextPuzzle = useRef<HTMLButtonElement>(null);
  const resultMessage = useRef<HTMLParagraphElement>(null);
  const instructionsTrigger = useRef<HTMLButtonElement>(null);
  const finished = round.status !== "playing";
  const guessesUsed = round.guesses.length;
  const keyboard = Object.fromEntries(
    Array.from(keyboardFeedback(round.guesses), ([letter, status]) => [letter, { status, label: feedbackLabels[status] }])
  );
  const result = round.status === "won"
    ? `You found ${roundAnswer(round)} in ${round.guesses.length} ${round.guesses.length === 1 ? "guess" : "guesses"}.`
    : `The word was ${roundAnswer(round)}.`;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Deduce | Intervls";
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    if (finished) (nextPuzzle.current ?? resultMessage.current)?.focus();
  }, [finished]);

  useEffect(() => {
    if (!showInstructions) instructionsTrigger.current?.focus();
  }, [showInstructions]);

  useLayoutEffect(() => {
    const scrollArea = gameContent.current;
    if (scrollArea) scrollArea.scrollTop = 0;
  }, [round.guesses.length]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea, select"))) return;

      if (/^[a-z]$/i.test(event.key)) {
        dispatch({ type: "letter", letter: event.key.toUpperCase() });
      } else if (event.key === "Backspace") {
        event.preventDefault();
        dispatch({ type: "delete" });
      } else if (event.key === "Enter" && !(target instanceof HTMLElement && target.closest("button, a"))) {
        event.preventDefault();
        if (!event.repeat) dispatch({ type: "submit" });
      }
    }

    if (finished || showInstructions) return;
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [dispatch, finished, showInstructions]);

  return (
    <main className="bw-page six-letter-page font-sans">
      <header className="six-letter-masthead" inert={showInstructions}>
        <Link aria-label="Intervls home" to="/"><BrandLogo /></Link>
        <div className="six-letter-masthead-actions">
          <label className="six-letter-appearance">
            <span>Appearance</span>
            <select aria-label="Appearance" value={preference} onChange={(event) => setPreference(event.target.value as ThemePreference)}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <GameActionButton action="rules" aria-haspopup="dialog" onClick={(event) => {
            instructionsTrigger.current = event.currentTarget;
            setShowInstructions(true);
          }} />
        </div>
      </header>

      <section aria-label="Guess board" className="six-letter-layout" inert={showInstructions}>
        <div className="six-letter-game-content" ref={gameContent}>
          <div className="six-letter-board-content">
            <div className="six-letter-intro">
              <h1>Deduce</h1>
              <p>Find the hidden word in six guesses.</p>
            </div>
            <div className="six-letter-play-area" ref={playArea} tabIndex={-1}>
              <div aria-label="Guesses used" className="bw-guess-counter six-letter-attempts" role="status">
                <p className="sr-only">{guessesUsed} of {attemptLimit} guesses used</p>
                {Array.from({ length: attemptLimit }, (_, index) => (
                  <span aria-hidden="true" className={index < guessesUsed ? "is-used" : undefined} key={index} />
                ))}
              </div>
              <GuessBoard draft={finished ? null : round.draft} guesses={round.guesses} />
            </div>
          </div>
        </div>

        <div className="bw-game-controls bw-game-controls--fade six-letter-controls">
          {finished ? (
            <div className="six-letter-result">
              <p ref={resultMessage} role="status" tabIndex={-1}>{result}</p>
              {round.answerIndex !== null ? <button className="bw-submit" onClick={() => {
                dispatch({ type: "next" });
                playArea.current?.focus();
              }} ref={nextPuzzle} type="button">Next puzzle</button> : null}
            </div>
          ) : (
            <>
              <GameInputMessage className="six-letter-message" message={round.message} />
              <GameSubmitButton onSubmit={() => {
                dispatch({ type: "submit" });
                playArea.current?.focus({ preventScroll: true });
              }} visible={round.draft.length === wordLength} />
            </>
          )}
          <BackwordKeyboard ariaLabel="Letter keyboard" disabled={finished} feedback={keyboard}
            onDelete={() => dispatch({ type: "delete" })} onLetter={(letter) => dispatch({ type: "letter", letter })} />
        </div>
      </section>
      {showInstructions ? <SixLetterInstructions onClose={() => setShowInstructions(false)} /> : null}
    </main>
  );
}
