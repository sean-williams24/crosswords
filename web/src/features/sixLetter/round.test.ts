import { describe, expect, it } from "vitest";
import { keyboardFeedback, roundAnswer, scoreGuess, startRound, updateRound } from "./round";

function submitWord(round: ReturnType<typeof startRound>, word: string) {
  for (const letter of word) {
    round = updateRound(round, { type: "letter", letter });
  }
  return updateRound(round, { type: "submit" });
}

const misses = ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"];

describe("Six-letter rounds", () => {
  it("reserves exact matches and allocates elsewhere feedback left to right", () => {
    const feedback = scoreGuess("LETTER", "TELLER");
    expect(feedback).toEqual(["elsewhere", "rightPlace", "elsewhere", "noMatch", "rightPlace", "rightPlace"]);
    expect(scoreGuess("LETTER", "TITTER")).toEqual(
      ["noMatch", "noMatch", "rightPlace", "rightPlace", "rightPlace", "rightPlace"]
    );
  });

  it("keeps the strongest keyboard feedback across repeated letters and later guesses", () => {
    let round = submitWord(startRound(), "TELLER");
    expect(Object.fromEntries(keyboardFeedback(round.guesses))).toMatchObject({ L: "elsewhere", E: "rightPlace", T: "elsewhere" });
    round = submitWord(round, "LITTLE");
    expect(Object.fromEntries(keyboardFeedback(round.guesses))).toMatchObject({
      L: "rightPlace", E: "rightPlace", T: "rightPlace", I: "noMatch"
    });
  });

  it("keeps the draft and attempt count when a guess is rejected", () => {
    const short = submitWord(startRound(), "LET");
    expect(short).toMatchObject({ draft: "LET", message: "Enter six letters.", guesses: [] });
    const unknown = submitWord(startRound(), "ZXZXZX");
    expect(unknown).toMatchObject({ draft: "ZXZXZX", message: "That word is outside the practice dictionary.", guesses: [] });
    expect(updateRound(unknown, { type: "delete" })).toMatchObject({ draft: "ZXZXZ", message: "" });

    const duplicate = submitWord(submitWord(startRound(), "TELLER"), "TELLER");
    expect(duplicate).toMatchObject({ draft: "TELLER", message: "You’ve already tried that word." });
    expect(duplicate.guesses).toHaveLength(1);
  });

  it("wins on a correct sixth guess and locks a round after a sixth miss", () => {
    const fifth = misses.slice(0, 5).reduce(submitWord, startRound());
    expect(fifth.status).toBe("playing");
    const won = submitWord(fifth, "LETTER");
    expect(won.status).toBe("won");
    expect(won.guesses).toHaveLength(6);

    const lost = submitWord(fifth, misses[5]);
    expect(lost.status).toBe("lost");
    expect(lost.guesses).toHaveLength(6);
    expect(submitWord(lost, "LETTER")).toBe(lost);
  });

  it("only dismisses feedback for the rejection that started the timer", () => {
    const rejected = submitWord(startRound(), "ZXZXZX");
    const retried = updateRound(rejected, { type: "submit" });

    expect(updateRound(retried, { type: "dismissMessage", round: rejected })).toBe(retried);
    expect(updateRound(retried, { type: "dismissMessage", round: retried }))
      .toEqual({ ...retried, message: "" });
  });

  it("clears the round when advancing and cycles through all three answers", () => {
    let round = startRound();
    expect(updateRound(round, { type: "next" })).toBe(round);
    for (const answer of ["LETTER", "PLANET", "VIOLET"]) {
      expect(roundAnswer(round)).toBe(answer);
      const solved = submitWord(round, answer);
      expect(solved.status).toBe("won");
      round = updateRound(solved, { type: "next" });
      expect(round).toMatchObject({ draft: "", guesses: [], message: "", status: "playing" });
      expect(keyboardFeedback(round.guesses).size).toBe(0);
    }
    expect(roundAnswer(round)).toBe("LETTER");
  });
});
