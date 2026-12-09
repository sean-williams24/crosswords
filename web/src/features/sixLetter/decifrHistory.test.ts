import { afterEach, describe, expect, it, vi } from "vitest";
import { cachedDecifrHistory, cachedDecifrPuzzle, loadDecifrArchiveMonth, loadDecifrArchiveMonths, refreshDecifrHistory, saveDecifrProgress } from "./daily";
import { decifrPoints } from "./round";
import { buildDecifrStats, decifrStreak } from "./decifrStats";

const server = vi.hoisted(() => ({ refresh: vi.fn(), from: vi.fn() }));
vi.mock("../../lib/supabase", () => ({
  supabase: { from: server.from, rpc: (name: string, params: unknown) => ({ abortSignal: () => server.refresh(name, params) }) }
}));

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

it("loads released Decifr archive months and keeps playable month data offline", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 12));
  const date = "2026-12-07";
  const puzzle = { date, answer: "LETTER" };
  const indexQuery = {
    select: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: [{ date }, { date: "2026-12-01" }, { date: "2026-11-30" }] })
  };
  const monthQuery = {
    select: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [puzzle] })
  };
  server.from.mockReset().mockReturnValueOnce(indexQuery).mockReturnValueOnce(monthQuery);

  expect(await loadDecifrArchiveMonths()).toEqual(["2026-12", "2026-11"]);
  expect(indexQuery.select).toHaveBeenCalledExactlyOnceWith("date");
  expect(indexQuery.lte).toHaveBeenCalledExactlyOnceWith("date", date);
  expect(await loadDecifrArchiveMonth("2026-12")).toEqual([puzzle]);
  expect(monthQuery.gte).toHaveBeenCalledExactlyOnceWith("date", "2026-12-01");
  expect(monthQuery.lt).toHaveBeenCalledExactlyOnceWith("date", "2027-01-01");
  expect(monthQuery.lte).toHaveBeenCalledExactlyOnceWith("date", date);
  expect(cachedDecifrPuzzle(date)).toEqual(puzzle);
  expect(await loadDecifrArchiveMonth("2027-01")).toEqual([]);
  expect(server.from).toHaveBeenCalledTimes(2);

  server.from.mockImplementation(() => { throw new Error("Offline"); });
  expect(await loadDecifrArchiveMonths()).toEqual(["2026-12", "2026-11"]);
  expect(await loadDecifrArchiveMonth("2026-12")).toEqual([puzzle]);
});

describe("Decifr rating history", () => {
  it("awards five points for the first two guesses and one point for the sixth", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(decifrPoints)).toEqual([0, 5, 5, 4, 3, 2, 1, 0]);
  });

  it("counts consecutive solves and resets on a loss or a gap", () => {
    const today = "2026-12-07";
    const previous = [
      { date: "2026-12-06", score: 1, updatedAt: 1 },
      { date: "2026-12-04", score: 5, updatedAt: 1 }
    ];
    expect(decifrStreak(previous, today)).toBe(1);
    expect(decifrStreak([...previous, { date: today, score: 4, updatedAt: 1 }], today)).toBe(2);
    expect(decifrStreak([...previous, { date: today, score: 0, updatedAt: 1 }], today)).toBe(0);
    expect(decifrStreak(previous, "2026-12-08")).toBe(0);
  });

  it("uses lifetime wins for distribution and only recent results for the score bar", () => {
    const stats = buildDecifrStats([
      { date: "2026-12-07", score: null, guessCount: 4, updatedAt: 1 },
      { date: "2026-12-06", score: 5, guessCount: 2, updatedAt: 1 },
      { date: "2026-12-05", score: 1, guessCount: 6, updatedAt: 1 },
      { date: "2026-12-04", score: 0, guessCount: 6, updatedAt: 1 },
      { date: "2026-11-11", score: 5, guessCount: 1, updatedAt: 1 }
    ], "2026-12-07");
    expect(stats.history).toHaveLength(14);
    expect(stats.history.slice(0, 5).map(({ outcome, guessCount }) => [outcome, guessCount])).toEqual([
      ["inProgress", 4], ["solved", 2], ["solved", 6], ["failed", 6], ["unplayed", null]
    ]);
    expect(stats).toMatchObject({
      rollingScore: 6, guessDistribution: { 1: 1, 2: 1, 6: 1 }, gamesWon: 3,
      currentStreak: 2, longestStreak: 2, winRate: 75
    });
  });

  it("projects local solves before sync, reconciles newer cloud wins, and isolates accounts", async () => {
    const date = "2026-12-07";
    localStorage.setItem(`intervls:deduce:v1:puzzle:${date}`, JSON.stringify({ date, answer: "LETTER" }));
    saveDecifrProgress("player", date, ["TELLER", "ROCKET", "LETTER"]);
    expect(cachedDecifrHistory("player")).toMatchObject([{ date, score: 4 }]);
    expect(cachedDecifrHistory("another")).toMatchObject([{ date, score: null }]);

    server.refresh.mockResolvedValueOnce({ data: [{ date, score: 5, updatedAt: Date.now() / 1000 + 1 }] });
    await refreshDecifrHistory("player", date, new AbortController().signal);
    expect(server.refresh).toHaveBeenCalledWith("deduce_rating_history", { p_today: date, p_account_id: "player" });
    expect(cachedDecifrHistory("player")).toMatchObject([{ date, score: 5 }]);
    expect(cachedDecifrHistory(undefined)).toMatchObject([{ date, score: null }]);
  });
});
