import { BackwordModal } from "../backword/components/BackwordModal";
import { feedbackLabels } from "./GuessBoard";
import type { LetterFeedback } from "./round";

const feedbackGuide: { status: LetterFeedback; description: string }[] = [
  { status: "rightPlace", description: "The letter is in the right position." },
  { status: "elsewhere", description: "The letter is in the word in a different position." },
  { status: "noMatch", description: "There are no more copies of this letter to match." }
];

export function SixLetterInstructions({ onClose }: { onClose: () => void }) {
  return (
    <BackwordModal onClose={onClose} title="How to Play">
      <div className="bw-modal-scroll six-letter-instructions">
        <p>Enter a six-letter word and press Submit. You have six guesses to find the hidden word.</p>
        <ul aria-label="Feedback guide" className="six-letter-legend" role="list">
          {feedbackGuide.map(({ status, description }) => (
            <li key={status}>
              <span aria-hidden="true" className="six-letter-swatch" data-feedback={status} />
              <div>
                <strong>{feedbackLabels[status]}</strong>
                <p>{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </BackwordModal>
  );
}
