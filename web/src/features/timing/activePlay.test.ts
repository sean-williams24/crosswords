import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { localDateString } from "../backword/date";
import { elapsedSeconds as anagramElapsed, placeTile, reviewAnagramPuzzle, startProgress } from "../anagram/engine";
import { deriveCrosswordStats, emptyProgress } from "../crossword/engine";
import { emptyProgress as emptyMidword, startProgress as startMidword, submitGuess, type MidwordPuzzle } from "../midword/engine";
import { anagramCloudRecord, chooseBestProgress, crosswordCloudRecord, midwordCloudRecord } from "../sync/progressSync";
import { useActivePlayTime } from "./useActivePlayTime";

afterEach(() => vi.restoreAllMocks());

describe("active play timing", () => {
  it("checkpoints hidden tabs and dialogs, resumes visible play, and saves on exit", () => {
    let tick = 10;
    let visibility: DocumentVisibilityState = "visible";
    vi.spyOn(performance, "now").mockImplementation(() => tick);
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    const save = vi.fn();
    const { result, rerender, unmount } = renderHook(({ playable }) => {
      const [progress, setProgress] = useState({ activePlayMilliseconds: 500, completedAt: null });
      const timing = useActivePlayTime(progress, "crossword", playable, (next) => {
        save(next.activePlayMilliseconds);
        setProgress(next);
      });
      return timing.read(progress).activePlayMilliseconds;
    }, { initialProps: { playable: true } });

    tick = 10_410;
    visibility = "hidden";
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBe(10_900);

    tick = 100_000;
    visibility = "visible";
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    tick = 101_200;
    rerender({ playable: false });
    expect(result.current).toBe(12_100);

    tick = 201_200;
    rerender({ playable: true });
    tick = 202_000;
    act(() => window.dispatchEvent(new Event("pagehide")));
    tick = 1_000_000;
    unmount();
    expect(save.mock.calls.flat()).toEqual([10_900, 12_100, 12_900]);
  });

  it("keeps active and older wall times together in crossword averages", () => {
    const end = new Date(2026, 11, 6, 15);
    const start = new Date(2026, 11, 6, 14);
    const previousEnd = new Date(2026, 11, 5, 15);
    const legacy = {
      ...emptyProgress({ id: "legacy", size: 9, date: localDateString(previousEnd) }, new Date(2026, 11, 5, 14)),
      completedAt: previousEnd.toISOString(), releaseDateScore: 5
    };
    const tracked = {
      ...emptyProgress({ id: "active", size: 9, date: localDateString(end) }, start),
      completedAt: end.toISOString(), activePlayMilliseconds: 600_500, releaseDateScore: 5
    };
    const stats = deriveCrosswordStats([legacy, tracked], end);
    expect(stats.averageSolveTimeSeconds).toBe(2_100);
    expect(stats.history.slice(0, 2).map((entry) => entry.solveTimeSeconds)).toEqual([600, 3_600]);
    const synced = chooseBestProgress(crosswordCloudRecord(tracked), crosswordCloudRecord(legacySameCompletion(tracked)));
    expect(synced.payload.activePlayMilliseconds).toBe(600_500);
  });

  it("uses a timed game's completed active time even when an earlier start syncs", () => {
    const now = new Date(2026, 11, 6, 15);
    const before = new Date(2026, 11, 6, 14);
    const earlier = new Date(2026, 11, 6, 13);
    const date = localDateString(now);
    const anagram = reviewAnagramPuzzle(date);
    const anagramStart = { ...startProgress(anagram, before), activePlayMilliseconds: 29_000 };
    const solved = [...anagram.answer].reduce(
      (progress, letter) => placeTile(progress, anagram, anagram.initialScramble.indexOf(letter), now),
      anagramStart
    );
    const syncedAnagram = chooseBestProgress(anagramCloudRecord(solved), anagramCloudRecord(startProgress(anagram, earlier)));
    expect(anagramElapsed(syncedAnagram.payload, now)).toBe(29);
    expect(syncedAnagram.release_score).toBe(5);

    const puzzle: MidwordPuzzle = { id: "midword", date, puzzleNumber: 1, firstWord: "BANK", secondWord: "BOOK", answer: "NOTE", alternatives: [] };
    const midwordStart = startMidword(emptyMidword(date, before), before);
    const result = submitGuess({ ...midwordStart, activePlayMilliseconds: 12_500, revealedLetterCount: 1 }, puzzle, "NOTE", () => true, now);
    const syncedMidword = chooseBestProgress(midwordCloudRecord(result.progress), midwordCloudRecord({ ...midwordStart, startedAt: earlier.toISOString() }));
    expect(syncedMidword.payload.elapsedSecondsAtCompletion).toBe(12);
    expect(syncedMidword.release_score).toBe(4);
  });
});

function legacySameCompletion<P extends { activePlayMilliseconds?: number; updatedAt?: string }>(progress: P): P {
  return { ...progress, activePlayMilliseconds: undefined, updatedAt: new Date(2026, 11, 6, 16).toISOString() };
}
