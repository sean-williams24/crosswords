export function HomeGameScore({ score }: { score: number }) {
  return (
    <span className={`home-game-card__score ${score === 5 ? "is-perfect" : ""}`}>
      <strong>{score}</strong>
      <small>/ 5</small>
    </span>
  );
}
