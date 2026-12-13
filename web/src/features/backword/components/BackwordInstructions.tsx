import { InstructionSection } from "../../../components/GameInstructions";
import { BACKWORD_GUESS_PROMPT, backwordOnboardingText } from "../onboarding";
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
    <BackwordModal backdropClassName="game-instructions-backdrop" className="bw-instructions game-instructions-dialog" onClose={onClose} title="How to Play">
      <div className="bw-modal-scroll game-instructions game-instructions-content">
        {showsRulesUpdate ? (
          <aside className="bw-rules-update">
            <h3><span aria-hidden="true">✦</span> Rules Updated</h3>
            <ul>
              <li>Correctly placed letters now stay revealed anywhere in the word.</li>
              <li>Wrong guesses three and four reveal a letter from the end if fewer than three letters are showing.</li>
            </ul>
          </aside>
        ) : null}

        <InstructionSection icon="attempts" title={BACKWORD_GUESS_PROMPT}>
          <p>Enter a valid six-letter word and press Submit.</p>
        </InstructionSection>

        <InstructionSection icon="example" title="Lock in the letters">
          <p>{backwordOnboardingText("connectedLetters", mode)}</p>
          <p>Letters in the wrong position aren’t highlighted, even if they’re in the answer.</p>
          <BackwordRevealExamples kind="exactMatch" />
        </InstructionSection>

        <InstructionSection icon="hint" title="Bonus letters">
          <p>{backwordOnboardingText("freeReveals", mode)}</p>
          {!hard ? <BackwordRevealExamples kind="freeLetters" /> : null}
        </InstructionSection>

        <section className="game-instructions__section">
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
        </section>

        <InstructionSection icon="scoring" title="Scoring">
          <p>{backwordOnboardingText("scoring", mode)}</p>
          <dl className="game-instructions__scoring">
            {scoringRows.map(([label, points]) => (
              <div key={label}><dt>{label}</dt><dd>{points}</dd></div>
            ))}
          </dl>
          <p>Solves add points to your rolling 14-day rating.</p>
        </InstructionSection>
      </div>
    </BackwordModal>
  );
}
