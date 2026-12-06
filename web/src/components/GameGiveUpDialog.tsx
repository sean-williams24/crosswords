import { GameConfirmationDialog, type GameConfirmationGame } from "./GameConfirmationDialog";

export function GameGiveUpDialog({ game, onClose, onConfirm, description = "This ends today’s attempt for zero points and reveals the answer. You cannot replay it for a higher score." }: {
  game: GameConfirmationGame;
  description?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return <GameConfirmationDialog description={description} game={game} kind="giveUp" onClose={onClose} onConfirm={onConfirm} />;
}
