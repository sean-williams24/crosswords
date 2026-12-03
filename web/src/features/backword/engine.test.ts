import {
  backwordScore,
  buildGuess,
  deriveStats,
  emptyProgress,
  exactMatchIndices,
  giveUp,
  replayReveals,
  submitGuess
} from "./engine";
import type { BackwordProgress } from "./types";
import { isValidEnglishWord } from "./wordValidator";

function progressWithGuesses(
  guesses: string[],
  outcome: BackwordProgress["outcome"] = "inProgress"
): BackwordProgress {
  return {
    ...emptyProgress("2026-08-03"),
    guesses,
    outcome,
    completedAt: outcome === "inProgress" ? null : new Date(2026, 7, 3, 12).toISOString()
  };
}

describe("Backword engine", () => {
  const acceptsAllWords = () => true;

  it.each([0, 2, 4])("giving up after %s guesses preserves history, reveals the answer, and locks a zero-point result", count => {
    const before = progressWithGuesses(Array(count).fill("BOTTLE"));
    const now = new Date(2026, 7, 3, 12);
    const ended = giveUp(before, now);
    expect(ended.guesses).toEqual(before.guesses);
    expect(ended.completedAt).toBe(now.toISOString());
    expect(ended.outcome).toBe("failed");
    expect(backwordScore(ended)).toBe(0);
    expect(replayReveals(ended, "CASTLE", "easy")).toEqual({
      indices: new Set([0, 1, 2, 3, 4, 5]),
      bonusIndices: new Set()
    });
    expect(submitGuess(ended, "CASTLE", "CASTLE", "easy", acceptsAllWords)).toBeNull();
    expect(giveUp(ended)).toBe(ended);
    expect(deriveStats([ended], now)).toMatchObject({ gamesPlayed: 1, gamesWon: 0, currentStreak: 0, rollingScore: 0 });
    expect(deriveStats([ended], now).history[0]).toMatchObject({ outcome: "gaveUp", guessCount: null });
    const won = progressWithGuesses(["CASTLE"], "won");
    expect(giveUp(won)).toBe(won);
  });

  it.each(["easy", "normal"] as const)("reveals nothing for the first two misses without any exact matches in %s mode", (mode) => {
    for (const guesses of [[], ["XXXXXX"], ["XXXXXX", "YYYYYY"]]) {
      expect(replayReveals(progressWithGuesses(guesses), "CASTLE", mode)).toEqual({
        indices: new Set(), bonusIndices: new Set()
      });
    }
  });

  it("cumulatively locks exact matches anywhere in the word, regardless of mode", () => {
    const progress = progressWithGuesses(["CXXXXX", "BXXXXE", "XXSXXX"]);
    expect(exactMatchIndices("CxxXxE", "CASTLE")).toEqual(new Set([0, 5]));
    expect(exactMatchIndices("CXXXX", "CASTLE")).toEqual(new Set());
    for (const mode of ["easy", "normal"] as const) {
      expect(replayReveals(progress, "CASTLE", mode)).toEqual({
        indices: new Set([0, 2, 5]), bonusIndices: new Set()
      });
    }
  });

  it("fills the last blank on misses three and four when under the threshold and keeps both bonus markers", () => {
    const guesses = ["CXXXXX", "CXXXXX", "CXXXXX", "CXXXXE"];
    expect(replayReveals(progressWithGuesses(guesses.slice(0, 3)), "CASTLE", "easy")).toEqual({
      indices: new Set([0, 5]), bonusIndices: new Set([5])
    });
    expect(replayReveals(progressWithGuesses(guesses), "CASTLE", "easy")).toEqual({
      indices: new Set([0, 4, 5]), bonusIndices: new Set([4, 5])
    });
    expect(replayReveals(progressWithGuesses(guesses), "CASTLE", "normal")).toEqual({
      indices: new Set([0, 5]), bonusIndices: new Set()
    });
  });

  it("skips a second free letter when the first brings the total to three, even with the last tile already filled", () => {
    const guesses = ["CXXXXE", "CXXXXE", "CXXXXE", "CXXXLE"];
    for (const count of [3, 4]) {
      expect(replayReveals(progressWithGuesses(guesses.slice(0, count)), "CASTLE", "easy")).toEqual({
        indices: new Set([0, 4, 5]), bonusIndices: new Set([4])
      });
    }
  });

  it("can award bonuses with zero exact matches and never gives away the last unknown letter", () => {
    const guesses = ["XXXXXX", "XXXXXX", "XXXXXX", "XXXXXX"];
    expect(replayReveals(progressWithGuesses(guesses), "CASTLE", "easy").bonusIndices).toEqual(new Set([4, 5]));
    expect(replayReveals(progressWithGuesses(["CAXXXX", "CAXXXX", "CASTLX"]), "CASTLE", "easy")).toEqual({
      indices: new Set([0, 1, 2, 3, 4]), bonusIndices: new Set()
    });
  });

  it("accepts the fully revealed word on the next attempt and scores that guess", () => {
    const progress = progressWithGuesses(["CAXXXX", "CAXXLE", "XXSTLE"]);
    const won = submitGuess(progress, "CASTLE", "", "easy", () => false, new Date(2026, 7, 3, 12));
    expect(won).toMatchObject({ outcome: "won", guesses: [...progress.guesses, "CASTLE"] });
    expect(backwordScore(won!)).toBe(2);
  });

  it("assembles a full guess from only the hidden input cells", () => {
    expect(buildGuess("CASTLE", "CASTLE", new Set())).toBe("CASTLE");
    expect(buildGuess("CASTL", "CASTLE", new Set([5]))).toBe("CASTLE");
    expect(buildGuess("ATLE", "CASTLE", new Set([0, 2]))).toBe("CASTLE");
    expect(buildGuess("CAS", "CASTLE", new Set([3, 4, 5]))).toBe("CASTLE");
    expect(buildGuess("CA", "CASTLE", new Set([3, 4, 5]))).toBeNull();
  });

  it("wins, fails after five guesses, and scores only on the release date", () => {
    const win = submitGuess(emptyProgress("2026-08-03"), "CASTLE", "CASTLE", "normal", acceptsAllWords, new Date(2026, 7, 3, 12));
    expect(win?.outcome).toBe("won");
    expect(win && backwordScore(win)).toBe(5);

    let failure = emptyProgress("2026-08-03");
    for (let guess = 0; guess < 5; guess += 1) {
      failure = submitGuess(failure, "CASTLE", "XXXXXX", "normal", acceptsAllWords, new Date(2026, 7, 3, 12))!;
    }
    expect(failure.outcome).toBe("failed");
    expect(backwordScore(failure)).toBe(0);

    const lateWin = { ...win!, completedAt: new Date(2026, 7, 4, 0, 1).toISOString() };
    expect(backwordScore(lateWin)).toBe(0);
  });

  it("rejects invalid guesses without changing progress but accepts the target answer", () => {
    const progress = emptyProgress("2026-08-03");
    const rejectsAllWords = () => false;

    expect(submitGuess(progress, "CASTLE", "XXXXXX", "normal", rejectsAllWords)).toBeNull();
    expect(progress.guesses).toEqual([]);

    expect(
      submitGuess(progress, "CASTLE", "CASTLE", "normal", rejectsAllWords)
    ).toMatchObject({ outcome: "won", guesses: ["CASTLE"] });
  });

  it("accepts a dictionary guess completed with already revealed letters", () => {
    const progress = progressWithGuesses(["CASTLE"]);

    expect(submitGuess(progress, "CANOPY", "GING", "normal", isValidEnglishWord)).toMatchObject({
      outcome: "inProgress",
      guesses: ["CASTLE", "CAGING"]
    });
  });

  it("derives aggregate stats and every release in the rolling 14-day history", () => {
    const todayWin = progressWithGuesses(["XXXXXX", "CASTLE"], "won");
    const yesterdayWin = {
      ...progressWithGuesses(["CASTLE"], "won"),
      date: "2026-08-02",
      completedAt: new Date(2026, 7, 2, 12).toISOString()
    };
    const failed = {
      ...progressWithGuesses(["A", "B", "C", "D", "E"], "failed"),
      date: "2026-08-01",
      completedAt: new Date(2026, 7, 1, 12).toISOString()
    };
    const stats = deriveStats([todayWin, yesterdayWin, failed], new Date(2026, 7, 3, 12));

    expect(stats.gamesPlayed).toBe(3);
    expect(stats.gamesWon).toBe(2);
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(2);
    expect(stats.winRate).toBe(66);
    expect(stats.guessDistribution[1]).toBe(1);
    expect(stats.guessDistribution[2]).toBe(1);
    expect(stats.rollingScore).toBe(9);
    expect(stats.history).toHaveLength(14);
    expect(stats.history[0]).toMatchObject({ date: "2026-08-03", outcome: "solved", score: 4 });
    expect(stats.history[3]).toMatchObject({ date: "2026-07-31", outcome: "unplayed" });
  });

  it("excludes archive progress from the 14-day stats history", () => {
    const archiveProgress = {
      ...progressWithGuesses(["A", "B"], "inProgress"),
      date: "2026-08-01"
    };

    const stats = deriveStats([archiveProgress], new Date(2026, 7, 12, 12));
    const archiveRow = stats.history.find((row) => row.date === "2026-08-01");

    expect(archiveRow).toMatchObject({ score: 0, guessCount: null, outcome: "unplayed" });
  });

  it("breaks the current streak after today's failed game", () => {
    const failedToday = progressWithGuesses(["A", "B", "C", "D", "E"], "failed");
    const wonYesterday = {
      ...progressWithGuesses(["CASTLE"], "won"),
      date: "2026-08-02",
      completedAt: new Date(2026, 7, 2, 12).toISOString()
    };
    expect(deriveStats([failedToday, wonYesterday], new Date(2026, 7, 3, 12)).currentStreak).toBe(0);
  });
});
