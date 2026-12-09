import { GameActionButton } from "../../components/GameActionButton";
import { GameMasthead } from "../../components/GameMasthead";
import { InfoTooltip } from "../../components/InfoTooltip";

export function AnagramHeader({ onDismissTip, onInfo, onStats, onGiveUp, showActions, showTip }: {
  onDismissTip: () => void;
  onInfo: () => void;
  onGiveUp?: () => void;
  onStats: () => void;
  showActions: boolean;
  showTip: boolean;
}) {
  return (
    <GameMasthead actionsLabel={showActions ? "Anagram actions" : undefined}>
      {onGiveUp ? <GameActionButton action="give-up" onClick={onGiveUp} /> : null}
      <GameActionButton action="stats" aria-label="Anagram stats" onClick={onStats} />
      <span className="bw-info-tip-anchor">
        <GameActionButton action="rules" aria-describedby={showTip ? "anagram-info-tip" : undefined} onClick={onInfo} />
        {showTip ? <InfoTooltip
          description="Tap Rules to view how to play and score points."
          id="anagram-info-tip"
          onDismiss={onDismissTip}
        /> : null}
      </span>
    </GameMasthead>
  );
}
