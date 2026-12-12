import { useEffect, useLayoutEffect, useRef } from "react";
import { GameInputMessage } from "../../components/GameInputMessage";
import { GameSubmitButton } from "../../components/GameSubmitButton";
import { BackwordKeyboard } from "../backword/components/BackwordKeyboard";
import { feedbackLabels, GuessBoard } from "./GuessBoard";
import { attemptLimit, invalidWordMessages, keyboardFeedback, roundAnswer, wordLength, type Action, type Round } from "./round";

export function SixLetterGame({ round, dispatch, inputBlocked, celebrating, onNextPuzzle }: {
  round: Round;
  dispatch: (action: Action) => void;
  inputBlocked: boolean;
  celebrating: boolean;
  onNextPuzzle?: () => void;
}) {
  const gameContent = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLDivElement>(null);
  const finished = round.status !== "playing";
  const wasFinished = useRef(finished);
  const guessesUsed = round.guesses.length;
  const canSubmit = round.draft.length === wordLength;
  const keyboard = Object.fromEntries(
    Array.from(keyboardFeedback(round.guesses), ([letter, status]) => [letter, { status, label: feedbackLabels[status] }])
  );
  const result = round.status === "won"
    ? `You found ${roundAnswer(round)} in ${round.guesses.length} ${round.guesses.length === 1 ? "guess" : "guesses"}.`
    : `The word was ${roundAnswer(round)}.`;

  useEffect(() => {
    if (wasFinished.current && !finished) playArea.current?.focus({ preventScroll: true });
    wasFinished.current = finished;
  }, [finished]);

  useEffect(() => {
    if (!Object.values(invalidWordMessages).includes(round.message)) return;
    const timer = window.setTimeout(() => dispatch({ type: "dismissMessage", round }), 2_000);
    return () => window.clearTimeout(timer);
  }, [dispatch, round]);

  useLayoutEffect(() => {
    const scrollArea = gameContent.current;
    const latestRow = scrollArea?.querySelector(".six-letter-draft")
      ?? scrollArea?.querySelector(".six-letter-guesses > :last-child");
    if (scrollArea && latestRow) {
      const bottomInset = parseFloat(getComputedStyle(scrollArea).paddingBottom) || 0;
      const rowBottom = latestRow.getBoundingClientRect().bottom - scrollArea.getBoundingClientRect().top + scrollArea.scrollTop;
      scrollArea.scrollTop = Math.max(0, rowBottom + bottomInset - scrollArea.clientHeight);
    }
  }, [guessesUsed, canSubmit, finished, round.message]);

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

    if (finished || inputBlocked) return;
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [dispatch, finished, inputBlocked]);

  return (
    <section aria-label="Guess board" className="six-letter-layout">
      <div className="six-letter-game-content" ref={gameContent}>
        <div className="six-letter-board-content">
          <div className="game-title-spacing six-letter-intro">
            <h1>Decifr</h1>
            <p>Find the hidden word in six guesses</p>
          </div>
          <div className="six-letter-play-area" ref={playArea} tabIndex={-1}>
            <div aria-label="Guesses used" className="bw-guess-counter six-letter-attempts" role="status">
              <p className="sr-only">{guessesUsed} of {attemptLimit} guesses used</p>
              {Array.from({ length: attemptLimit }, (_, index) => (
                <span aria-hidden="true" className={index < guessesUsed ? "is-used" : undefined} key={index} />
              ))}
            </div>
            <GuessBoard celebrating={celebrating} draft={finished ? null : round.draft} guesses={round.guesses} showUnusedRows />
          </div>
        </div>
      </div>

      <div className="bw-game-controls bw-game-controls--fade six-letter-controls">
        {finished ? (
          <div className="six-letter-result">
            <p role="status">{result}</p>
            {onNextPuzzle ? <button className="bw-submit" onClick={onNextPuzzle} type="button">Next puzzle</button> : null}
          </div>
        ) : (
          <>
            <GameInputMessage className="six-letter-message" message={round.message} />
            <GameSubmitButton onSubmit={() => {
              dispatch({ type: "submit" });
              playArea.current?.focus({ preventScroll: true });
            }} visible={canSubmit} />
          </>
        )}
        <BackwordKeyboard ariaLabel="Letter keyboard" disabled={finished} feedback={keyboard}
          onDelete={() => dispatch({ type: "delete" })} onLetter={(letter) => dispatch({ type: "letter", letter })} />
      </div>
    </section>
  );
}
