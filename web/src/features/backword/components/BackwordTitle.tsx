import { BackwordLogo } from "./BackwordLogo";

export function BackwordTitle({ puzzleNumber }: { puzzleNumber?: number }) {
  return <div className="game-title-spacing bw-game-title backword-title">
    <h1><BackwordLogo large /></h1>
    {puzzleNumber !== undefined ? <p className="backword-issue">Puzzle #{puzzleNumber}</p> : null}
  </div>;
}
