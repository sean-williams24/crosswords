export function MidwordTitle({ puzzleNumber }: { puzzleNumber?: number }) {
  return <div className="game-title-spacing bw-game-title midword-title">
    <h1 className="bw-logo-lockup bw-logo-lockup--large"><img alt="Midword" className="bw-logo bw-logo--large" src="/brand/midword-logo.png" /></h1>
    <p className="midword-issue">{puzzleNumber !== undefined ? `Puzzle #${puzzleNumber}` : "\u00a0"}</p>
  </div>;
}
