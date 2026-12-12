import { wordLength } from "./round";

const winLetterStaggerMs = 110;
const winLetterDurationMs = 360;

export const winRevealDurationMs = (wordLength - 1) * winLetterStaggerMs + winLetterDurationMs;

export function winTileAnimationStyle(index: number) {
  return {
    animationDelay: `${index * winLetterStaggerMs}ms`,
    animationDuration: `${winLetterDurationMs}ms`
  };
}
