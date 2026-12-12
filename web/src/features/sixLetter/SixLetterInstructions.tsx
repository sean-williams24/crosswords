import { InstructionSection } from "../../components/GameInstructions";
import { BackwordModal } from "../backword/components/BackwordModal";
import { GuessBoard } from "./GuessBoard";
import { attemptLimit, decifrPoints, restoreRound } from "./round";

const example = restoreRound("CANDLE", ["CANNED"]);
const scoringRules = [
  { label: "Win in 1 or 2 guesses", points: decifrPoints(2) },
  ...Array.from({ length: attemptLimit - 2 }, (_, index) => {
    const count = index + 3;
    return { label: "Win in " + count + " guesses", points: decifrPoints(count) };
  }),
  { label: "Loss or missed", points: 0 }
];

export function SixLetterInstructions({ isPractice, onClose }: { isPractice: boolean; onClose: () => void }) {
  return (
    <BackwordModal
      backdropClassName="six-letter-instructions-backdrop game-instructions-backdrop"
      className="six-letter-instructions-dialog game-instructions-dialog"
      onClose={onClose}
      title="How to Play"
    >
      <div className="bw-modal-scroll game-instructions six-letter-instructions">
        <InstructionSection icon="attempts" title={isPractice ? "Six guesses to decipher the word" : "Six guesses to decipher today’s word"}>
          <p>Enter a valid six-letter word and press Submit.</p>
        </InstructionSection>

        <InstructionSection icon="example" title="Read the tiles">
          <p>After each guess, the tiles show how your letters match the answer.</p>
          <div className="six-letter-instructions-example">
            <p>Example answer: <strong>{example.answer}</strong></p>
            <GuessBoard draft={null} guesses={example.guesses} guessListLabel="Example guess" />
            <p><strong>Purple:</strong> C, A and N are in the right spots.</p>
            <p><strong>Coral:</strong> E and D each belong in a different spot.</p>
            <p><strong>Grey:</strong> The second N has no match. The answer only has one N, already in the right spot.</p>
          </div>
        </InstructionSection>

        {isPractice ? null : (
          <InstructionSection icon="scoring" title="Scoring">
            <dl className="game-instructions__scoring">
              {scoringRules.map(({ label, points }) => (
                <div key={label}><dt>{label}</dt><dd>{points} {points === 1 ? "pt" : "pts"}</dd></div>
              ))}
            </dl>
            <p>Solves add points to your rolling 14-day rating.</p>
          </InstructionSection>
        )}
      </div>
    </BackwordModal>
  );
}
