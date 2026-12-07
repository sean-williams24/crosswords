import { afterEach, describe, expect, it, vi } from "vitest";
import { cachedDeduceHistory, refreshDeduceHistory, saveDeduceProgress } from "./daily";
import { deducePoints } from "./round";
import { buildDeduceStats, deduceStreak } from "./deduceStats";

const server = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("../../lib/supabase", () => ({
  supabase: { rpc: (name: string, params: unknown) => ({ abortSignal: () => server.refresh(name, params) }) }
}));

afterEach(() => localStorage.clear());

describe("Deduce rating history", () => {
  it("awards five points for the first two guesses and one point for the sixth", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(deducePoints)).toEqual([0, 5, 5, 4, 3, 2, 1, 0]);
  });

  it("counts consecutive solves and resets on a loss or a gap", () => {
    const today = "2026-12-07";
    const previous = [
      { date: "2026-12-06", score: 1, updatedAt: 1 },
      { date: "2026-12-04", score: 5, updatedAt: 1 }
    ];
    expect(deduceStreak(previous, today)).toBe(1);
    expect(deduceStreak([...previous, { date: today, score: 4, updatedAt: 1 }], today)).toBe(2);
    expect(deduceStreak([...previous, { date: today, score: 0, updatedAt: 1 }], today)).toBe(0);
    expect(deduceStreak(previous, "2026-12-08")).toBe(0);
  });

  it("uses lifetime wins for distribution and only recent results for the score bar", () => {
    const stats = buildDeduceStats([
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
    saveDeduceProgress("player", date, ["TELLER", "ROCKET", "LETTER"]);
    expect(cachedDeduceHistory("player")).toMatchObject([{ date, score: 4 }]);
    expect(cachedDeduceHistory("another")).toMatchObject([{ date, score: null }]);

    server.refresh.mockResolvedValueOnce({ data: [{ date, score: 5, updatedAt: Date.now() / 1000 + 1 }] });
    await refreshDeduceHistory("player", date, new AbortController().signal);
    expect(server.refresh).toHaveBeenCalledWith("deduce_rating_history", { p_today: date, p_account_id: "player" });
    expect(cachedDeduceHistory("player")).toMatchObject([{ date, score: 5 }]);
    expect(cachedDeduceHistory(undefined)).toMatchObject([{ date, score: null }]);
  });
});
