import { validEnglishWords } from "../backword/validGuesses";

export const wordLength = 6;
export const attemptLimit = 6;
const answers = ["LETTER", "PLANET", "VIOLET"];

export type LetterFeedback = "rightPlace" | "elsewhere" | "noMatch";
const feedbackStrength: Record<LetterFeedback, number> = {
  rightPlace: 3,
  elsewhere: 2,
  noMatch: 1
};

export type Guess = { word: string; feedback: LetterFeedback[] };
type Round = {
  answerIndex: number;
  draft: string;
  guesses: Guess[];
  message: string;
  status: "playing" | "won" | "lost";
};

export type Action =
  | { type: "letter"; letter: string }
  | { type: "delete" }
  | { type: "submit" }
  | { type: "next" };

export function startRound(answerIndex = 0): Round {
  return { answerIndex, draft: "", guesses: [], message: "", status: "playing" };
}

export function roundAnswer(round: Round): string {
  return answers[round.answerIndex];
}

export function scoreGuess(answer: string, guess: string): LetterFeedback[] {
  const unmatched = new Map<string, number>();
  const letters = [...guess];

  letters.forEach((letter, index) => {
    const answerLetter = answer[index];
    if (letter !== answerLetter) {
      unmatched.set(answerLetter, (unmatched.get(answerLetter) ?? 0) + 1);
    }
  });

  return letters.map((letter, index) => {
    if (letter === answer[index]) return "rightPlace";
    const count = unmatched.get(letter) ?? 0;
    if (!count) return "noMatch";
    unmatched.set(letter, count - 1);
    return "elsewhere";
  });
}

export function keyboardFeedback(guesses: readonly Guess[]) {
  const known = new Map<string, LetterFeedback>();
  for (const { word, feedback } of guesses) {
    feedback.forEach((status, index) => {
      const letter = word[index];
      const previous = known.get(letter);
      if (!previous || feedbackStrength[status] > feedbackStrength[previous]) {
        known.set(letter, status);
      }
    });
  }
  return known;
}

export function updateRound(round: Round, action: Action): Round {
  if (round.status !== "playing") {
    return action.type === "next" ? startRound((round.answerIndex + 1) % answers.length) : round;
  }

  switch (action.type) {
    case "next":
      return round;
    case "letter":
      if (round.draft.length === wordLength) return round;
      return { ...round, draft: round.draft + action.letter, message: "" };
    case "delete":
      return { ...round, draft: round.draft.slice(0, -1), message: "" };
    case "submit": {
      const word = round.draft;
      if (word.length !== wordLength) return { ...round, message: "Enter six letters." };
      if (!validEnglishWords.has(word)) return { ...round, message: "That word is outside the practice dictionary." };
      if (round.guesses.some((guess) => guess.word === word)) {
        return { ...round, message: "You’ve already tried that word." };
      }

      const answer = roundAnswer(round);
      const guesses = [...round.guesses, { word, feedback: scoreGuess(answer, word) }];
      const status = word === answer ? "won" : guesses.length === attemptLimit ? "lost" : "playing";
      return { ...round, draft: "", guesses, message: "", status };
    }
  }
}
