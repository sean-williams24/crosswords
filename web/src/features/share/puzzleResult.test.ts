import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildDecifrStats } from "../sixLetter/decifrStats";
import { puzzleResultCardSvg } from "./PuzzleResultShare";
import { buildAnagramShareResult, buildBackwordShareResult, buildCrosswordShareResult, buildDecifrShareResult, formatCompletionTime, shareUrl } from "./puzzleResult";

const rating = {
  days: [],
  maxPoints: 140,
  totalPoints: 68,
  fraction: 68 / 140,
  tier: "Linguist" as const
};

describe("puzzle share results", () => {
  it.each([true, false])("shares Decifr's dated puzzle and aggregate stats (won: %s)", won => {
    const date = "2026-12-07";
    const guessCount = won ? 3 : 6;
    const stats = buildDecifrStats([{ date, score: won ? 4 : 0, guessCount, updatedAt: null }], date);
    const result = buildDecifrShareResult({ date, issueNumber: 1, won, guessCount, stats, rating });

    expect(result).toMatchObject({ game: "decifr", outcome: won ? "SOLVED" : "COMPLETED", score: won ? 4 : 0,
      primaryStat: { label: "ATTEMPTS", value: `${guessCount}/6` }, timeStat: null });
    expect(result.url).toBe("https://intervls.com/decifr/2026-12-07?utm_source=share&utm_medium=social&utm_campaign=completed_puzzle");
    expect(result.caption).toContain(won ? "I solved Decifr #1" : "I completed Decifr #1");
    const card = puzzleResultCardSvg(result);
    expect(card).toContain("Decifr #1");
    expect(card).toContain("ATTEMPTS");
  });

  it.each(["daily", "weekly"] as const)("shares a %s give-up as a completed reveal with its retained score", kind => {
    const result = buildCrosswordShareResult({
      kind,
      puzzle: { puzzleNumber: 4 },
      progress: {
        schemaVersion: 1, puzzleId: "revealed", date: "2026-09-13", size: kind === "daily" ? 9 : 13,
        entries: [], completedClueIds: [0, 1], hintedClueIds: [], hintsUsed: 0,
        startedAt: "2026-09-13T10:00:00Z", completedAt: "2026-09-23T10:00:00Z",
        gaveUpAt: "2026-09-23T10:00:00Z", gaveUpScore: 2, releaseDateScore: 2
      },
      stats: { totalSolved: 0, currentStreak: 0, longestStreak: 0, averageSolveTimeSeconds: null, rollingScore: 2, history: [] },
      rating,
      origin: "https://example.com"
    });
    expect(result).toMatchObject({ outcome: "COMPLETED", score: 2, totalGamesSolved: 0, primaryStat: { label: "TIME" } });
    expect(result.caption).not.toContain("SOLVED");
  });
  it("builds a scored Backword result without including the answer or guesses", () => {
    const answer = "CASTLE";
    const result = buildBackwordShareResult({
      progress: {
        schemaVersion: 1,
        date: "2026-09-16",
        guesses: ["BOTTLE", answer],
        outcome: "won",
        completedAt: "2026-09-16T14:24:00.000Z"
      },
      stats: { gamesPlayed: 4, gamesWon: 4, currentStreak: 4, longestStreak: 4, winRate: 100, guessDistribution: { 1: 0, 2: 1, 3: 0, 4: 0, 5: 0 }, rollingScore: 18, history: [] },
      word: { puzzleNumber: 32 },
      rating,
      origin: "https://www.playbackword.com"
    });

    expect(result).toMatchObject({ game: "backword", issueNumber: 32, outcome: "SOLVED", score: 4, streak: 4, totalGamesSolved: 4, primaryStat: { value: "2 / 5" }, timeStat: { label: "COMPLETED AT" }, ratingTier: "Linguist", ratingPoints: 68 });
    expect(result.url).toBe("https://www.playbackword.com/backword/2026-09-16?utm_source=share&utm_medium=social&utm_campaign=completed_puzzle");
    expect(`${result.caption}${puzzleResultCardSvg(result)}`).not.toContain(answer);
    expect(`${result.caption}${puzzleResultCardSvg(result)}`).not.toContain("BOTTLE");
  });

  it("uses the Intervls vector wordmark while retaining the game title", () => {
    const card = puzzleResultCardSvg({
      game: "backword", gameName: "Backword", issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    });

    expect(card).toContain(`<image href="${window.location.origin}/brand/intervls-dark.svg"`);
    expect(card).not.toContain('<g aria-label="Backword logo"');
    expect(card).toContain('width="1080" height="1080"');
    expect(card).toContain('<rect width="1080" height="1080" rx="48" fill="#293364"/>');
    expect(card).toContain('fill="#999999" font-family="Outfit, sans-serif" font-size="31" font-weight="700" letter-spacing="3">TODAY\'S SCORE</text>');
    expect(card).toContain('font-size="52" font-weight="400">5 pts</text>');
    expect(card).toContain(">1 day</text>");
    expect(card).not.toContain("DAY STREAK");
    expect(card).toContain(">Linguist</text><text x=\"94\" y=\"695\" fill=\"#ffffff\" font-family=\"Outfit, sans-serif\" font-size=\"44\" font-weight=\"400\">68/140 pts</text>");
    expect(card).toContain("SOLVED");
    expect(card).toContain('font-family="Outfit, sans-serif"');
    expect(card).not.toContain('font-family="Arial, sans-serif"');
    expect(card).toContain('<text x="1016" y="1010" fill="#e0ddd6" font-family="Outfit, sans-serif" font-size="55" font-weight="700" letter-spacing="3" text-anchor="end">intervls.com</text>');
    expect(card).not.toContain("PLAY →");
    expect(card).not.toContain("<circle");
  });

  it("uses the Backword home-card blue for BACK in the shared vector wordmark", () => {
    const logo = readFileSync(resolve(process.cwd(), "public/brand/backword-logo-share.svg"), "utf8");

    expect(logo).toContain('<g fill="#5B8DC9" fill-rule="evenodd">');
    expect(logo).not.toContain('#B8E0FF');
  });

  it("uses the singular score unit for one point", () => {
    const card = puzzleResultCardSvg({
      game: "backword", gameName: "Backword", issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 1, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    });

    expect(card).toContain(">1 pt</text>");
    expect(card).not.toContain(">1 pts</text>");
  });

  it("embeds Outfit Bold when creating a shareable SVG", () => {
    const card = puzzleResultCardSvg({
      game: "backword", gameName: "Backword", issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    }, undefined, { bold: "data:font/ttf;base64,OUTFIT" });

    expect(card).toContain('@font-face { font-family: "Outfit"; src: url("data:font/ttf;base64,OUTFIT") format("truetype"); font-weight: 700; }');
  });

  it("embeds Outfit Regular for the smaller result values", () => {
    const card = puzzleResultCardSvg({
      game: "backword", gameName: "Backword", issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    }, undefined, { regular: "data:font/ttf;base64,REGULAR" });

    expect(card).toContain('@font-face { font-family: "Outfit"; src: url("data:font/ttf;base64,REGULAR") format("truetype"); font-weight: 400; }');
    expect(card).toContain('font-size="52" font-weight="400">5 pts</text>');
  });

  it("accepts an embedded logo source for rasterized sharing", () => {
    const card = puzzleResultCardSvg({
      game: "backword", gameName: "Backword", issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    }, "data:image/png;base64,LOGO");

    expect(card).toContain('<image href="data:image/png;base64,LOGO"');
  });

  it("uses the matching iOS share-card palette for every game", () => {
    const base = {
      issueNumber: 7, date: "2026-09-16", outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 7,
      ratingTier: "Linguist", ratingPoints: 68, ratingMaxPoints: 140,
      primaryStat: { label: "ATTEMPTS", value: "1 / 5" }, url: "https://www.playbackword.com/backword/2026-09-16", caption: ""
    };

    const backwordCard = puzzleResultCardSvg({ ...base, game: "backword", gameName: "Backword" });
    expect(backwordCard).toContain('fill="#293364"');
    expect(backwordCard).toContain('fill="#999999"');
    expect(backwordCard).toContain('fill="#e0ddd6" font-family="Outfit, sans-serif" font-size="55"');
    const dailyCard = puzzleResultCardSvg({ ...base, game: "daily_crossword", gameName: "Quick Crossword" });
    expect(dailyCard).toContain('fill="#43668f"');
    expect(dailyCard).toContain('fill="#e0ddd6" font-family="Outfit, sans-serif" font-size="55"');
    const proCard = puzzleResultCardSvg({ ...base, game: "weekly_crossword", gameName: "Pro Crossword" });
    expect(proCard).toContain('fill="#1e1d1b"');
    expect(proCard).toContain('rx="48" fill="none" stroke="url(#pro-border)"');
    expect(proCard).toContain('fill="#ebb838" font-family="Outfit, sans-serif" font-size="55"');
    const anagramCard = puzzleResultCardSvg({ ...base, game: "anagram", gameName: "Anagram" });
    expect(anagramCard).toContain('fill="#aa4d12"');
    expect(anagramCard).toContain('fill="#f9d7bc"');
    expect(anagramCard).toContain('fill="#fff1e5" font-family="Outfit, sans-serif" font-size="55"');
  });

  it.each([
    [0, "00:00:00"], [45, "00:00:45"], [59, "00:00:59"], [60, "00:01:00"],
    [3599, "00:59:59"], [3600, "01:00:00"], [4845, "01:20:45"],
    [90061, "25:01:01"], [360000, "100:00:00"]
  ] as const)("builds a spoiler-free Anagram result with %i seconds shown as %s", (seconds, expectedTime) => {
    const answer = "TRIANGLE";
    const scramble = "RAGTLINE";
    const result = buildAnagramShareResult({
      puzzle: { puzzleNumber: 1 },
      progress: {
        schemaVersion: 1,
        puzzleID: "anagram-id",
        date: "2026-10-01",
        startedAt: "2026-10-01T10:00:00.000Z",
        trayOrder: [0, 1, 2, 3, 4, 5, 6, 7],
        placedTileIDs: [3, 0, 5, 1, 6, 2, 4, 7],
        placementHistory: [3, 0, 5, 1, 6, 2, 4, 7],
        hintUsed: false,
        hintSource: null,
        penaltySeconds: 30,
        lockedCellIndex: null,
        lockedTileID: null,
        outcome: "solved",
        completedAt: "2026-10-01T10:00:45.000Z",
        elapsedSecondsAtCompletion: seconds,
        releaseDateScore: 4,
        updatedAt: "2026-10-01T10:00:45.000Z"
      },
      stats: { solved: 3, streak: 2 },
      rating,
      origin: "https://www.playbackword.com"
    });

    expect(result).toMatchObject({
      game: "anagram",
      issueNumber: 1,
      score: 4,
      primaryStat: { label: "SOLVE TIME", value: expectedTime },
      timeStat: { label: "PENALTY", value: "+00:00:30" }
    });
    expect(result.caption).toContain(expectedTime);
    expect(result.caption).toContain("+00:00:30");
    expect(puzzleResultCardSvg(result)).toContain(`>${expectedTime}</text>`);
    expect(result.url).toContain("/anagram/2026-10-01?");
    expect(`${result.caption}${puzzleResultCardSvg(result)}`).not.toMatch(new RegExp(`${answer}|${scramble}`, "i"));
  });

  it("makes a failed Backword result neutral and spoiler-safe", () => {
    const answer = "CASTLE";
    const result = buildBackwordShareResult({
      progress: { schemaVersion: 1, date: "2026-09-16", guesses: ["BOTTLE", "BANGLE", "BUNGLE", "BUNDLE", "JUNGLE"], outcome: "failed", completedAt: "2026-09-16T14:24:00.000Z" },
      stats: { gamesPlayed: 4, gamesWon: 3, currentStreak: 0, longestStreak: 3, winRate: 75, guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, rollingScore: 12, history: [] },
      word: { puzzleNumber: 32 }, rating, origin: "https://www.playbackword.com"
    });

    expect(result).toMatchObject({ outcome: "COMPLETED", score: 0, primaryStat: { value: "5 / 5" } });
    expect(result.caption).not.toMatch(/failed|lost|castle|bottle/i);
  });

  it.each([[302, "00:05:02"], [4845, "01:20:45"]] as const)("builds daily and weekly crossword results with %i seconds shown as %s", (seconds, expectedTime) => {
    const progress = {
      schemaVersion: 1 as const, puzzleId: "puzzle-id", date: "2026-09-16", size: 9, entries: [["A"]], completedClueIds: [1], hintedClueIds: [], hintsUsed: 0,
      startedAt: "2026-09-16T14:00:00.000Z", completedAt: new Date(Date.parse("2026-09-16T14:00:00.000Z") + seconds * 1000).toISOString(), releaseDateScore: 5
    };
    const daily = buildCrosswordShareResult({ progress, puzzle: { puzzleNumber: 8 }, stats: { totalSolved: 1, currentStreak: 2, longestStreak: 2, averageSolveTimeSeconds: null, rollingScore: 5, history: [] }, kind: "daily", rating, origin: "https://www.playbackword.com" });
    const weekly = buildCrosswordShareResult({ progress: { ...progress, size: 13, isWeekly: true }, puzzle: { puzzleNumber: 3 }, stats: { totalSolved: 1, currentStreak: 1, longestStreak: 1, averageSolveTimeSeconds: null, rollingScore: 5, recentHistory: [], previousHistory: [] }, kind: "weekly", rating, origin: "https://www.playbackword.com" });

    expect(daily).toMatchObject({ game: "daily_crossword", gameName: "Quick Crossword", score: 5, totalGamesSolved: 1, primaryStat: { label: "SOLVE TIME", value: expectedTime }, timeStat: null });
    expect(weekly).toMatchObject({ game: "weekly_crossword", gameName: "Pro Crossword", issueNumber: 3, totalGamesSolved: 1, primaryStat: { label: "SOLVE TIME", value: expectedTime }, timeStat: null });
    for (const result of [daily, weekly]) {
      expect(result.caption).toContain(expectedTime);
      expect(puzzleResultCardSvg(result)).toContain(`>${expectedTime}</text>`);
    }
    expect(`${daily.caption}${puzzleResultCardSvg(daily)}`).not.toContain("puzzle-id");
    expect(`${daily.caption}${puzzleResultCardSvg(daily)}`).not.toContain("Test clue");
  });

  it("links each game type to its exact issue with attribution", () => {
    expect(shareUrl("daily_crossword", "2026-09-16", "https://playbackword.com")).toContain("/crossword/2026-09-16?");
    expect(shareUrl("weekly_crossword", "2026-09-14", "https://playbackword.com")).toContain("/weekly-crossword/2026-09-14?");
  });

  it("formats Backword completion times as a local 24-hour clock with seconds", () => {
    const completedAt = "2026-09-16T14:24:45.000Z";
    const local = new Date(completedAt);
    const expected = [local.getHours(), local.getMinutes(), local.getSeconds()]
      .map((part) => String(part).padStart(2, "0")).join(":");
    expect(formatCompletionTime(completedAt)).toBe(expected);
    expect(formatCompletionTime("2026-09-16T00:00:00")).toBe("00:00:00");
    expect(formatCompletionTime(null)).toBe("—");
    expect(formatCompletionTime("invalid")).toBe("—");
  });
});


it("defaults all five shared game links to Intervls", () => {
  for (const game of ["backword", "midword", "anagram", "daily_crossword", "weekly_crossword"] as const) {
    expect(new URL(shareUrl(game, "2026-10-29")).origin).toBe("https://intervls.com");
  }
});
