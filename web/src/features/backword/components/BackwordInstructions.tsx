import { BACKWORD_GUESS_PROMPT, BACKWORD_ONBOARDING_STEPS, backwordOnboardingText } from "../onboarding";
import type { BackwordMode } from "../types";
import { BackwordModal } from "./BackwordModal";
import { BackwordRevealExamples } from "./BackwordRevealExamples";

type BackwordInstructionsProps = {
  mode: BackwordMode;
  onClose: () => void;
  onModeChange: (mode: BackwordMode) => void;
  showsRulesUpdate: boolean;
};

const scoringRows = [
  ["Win in 1 guess", "5 pts"],
  ["Win in 2 guesses", "4 pts"],
  ["Win in 3 guesses", "3 pts"],
  ["Win in 4 guesses", "2 pts"],
  ["Win in 5 guesses", "1 pt"],
  ["Loss or missed", "0 pts"]
];

export function BackwordInstructions({ mode, onClose, onModeChange, showsRulesUpdate }: BackwordInstructionsProps) {
  const hard = mode === "normal";

  return (
    <BackwordModal className="bw-instructions" onClose={onClose} title="How to Play">
      <div className="bw-modal-scroll">
        {showsRulesUpdate ? (
          <aside className="bw-rules-update">
            <h3><span aria-hidden="true">✦</span> Rules Updated</h3>
            <ul>
              <li>Correctly placed letters now stay revealed anywhere in the word.</li>
              <li>Wrong guesses three and four reveal a letter from the end if fewer than three letters are showing.</li>
            </ul>
          </aside>
        ) : null}

        <div className="bw-rule-list">
          <p>{BACKWORD_GUESS_PROMPT}</p>
          {BACKWORD_ONBOARDING_STEPS.map((step) => (
            <div className="bw-rule" key={step}>
              <p>{backwordOnboardingText(step, mode)}</p>
              {step === "connectedLetters" ? <BackwordRevealExamples kind="exactMatch" /> : null}
              {step === "freeReveals" && !hard ? <BackwordRevealExamples kind="freeLetters" /> : null}
            </div>
          ))}
        </div>

        <div className="bw-divider" />
        <label className="bw-mode-row">
          <span>
            <strong>Hard Mode - {hard ? "On" : "Off"}</strong>
            <small>Turn on to play without bonus letters</small>
          </span>
          <input
            aria-label="Hard Mode"
            checked={hard}
            onChange={(event) => onModeChange(event.target.checked ? "normal" : "easy")}
            role="switch"
            type="checkbox"
          />
        </label>

        <div className="bw-divider" />
        <section className="bw-scoring">
          <h3>Scoring</h3>
          {scoringRows.map(([label, points]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{points}</strong>
            </div>
          ))}
        </section>
      </div>
    </BackwordModal>
  );
}
