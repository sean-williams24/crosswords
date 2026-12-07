import type { ReactNode } from "react";
import { localDateString } from "../features/backword/date";
import { DailyCompletionNavigation } from "../features/home/DailyCompletionNavigation";
import type { DailyGame } from "../features/home/dailyChallenge";
import { PuzzleResultShare } from "../features/share/PuzzleResultShare";
import type { PuzzleShareResult } from "../features/share/puzzleResult";
import "./GameCompletionControls.css";

export function GameCompletionControls({ children, result, game, dailyReleaseDate, onClose }: {
  children: ReactNode;
  result: PuzzleShareResult | null;
  game?: DailyGame;
  dailyReleaseDate?: string;
  onClose: () => void;
}) {
  return <div className="game-completion-controls">
    {result ? <PuzzleResultShare result={result} showIcon showPreview={false} /> : null}
    {result && game && dailyReleaseDate === localDateString()
      ? <DailyCompletionNavigation date={dailyReleaseDate} game={game} onClose={onClose} />
      : null}
    {children}
  </div>;
}
