import type { BackwordMode, BackwordOnboardingStep, BackwordSettings } from "./types";

export const BACKWORD_ONBOARDING_STEPS: readonly BackwordOnboardingStep[] = [
  "sixGuesses",
  "connectedLetters",
  "freeReveals",
  "scoring"
];

export const BACKWORD_GUESS_PROMPT = "Guess the six-letter word in five tries";

export function pendingBackwordOnboardingSteps(settings: BackwordSettings): BackwordOnboardingStep[] {
  if (settings.hasSeenOnboarding) return [];
  return BACKWORD_ONBOARDING_STEPS.filter((step) => !settings.dismissedOnboardingSteps.includes(step));
}

export function backwordOnboardingText(step: BackwordOnboardingStep, mode: BackwordMode): string {
  switch (step) {
    case "sixGuesses":
      return BACKWORD_GUESS_PROMPT;
    case "connectedLetters":
      return "Get a letter in the right spot and it stays locked in";
    case "freeReveals":
      return mode === "normal"
        ? "Only letters you guess in the correct position are revealed. No free letters given."
        : "If fewer than three correct letters have been found by the third and fourth guesses, a letter from the end of the word is revealed";
    case "scoring":
      return "The fewer guesses you need, the more points you score";
  }
}
