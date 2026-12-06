import { describe, expect, it } from "vitest";
import { backwordCloudRecord, chooseBestProgress, crosswordCloudRecord, progressMatches } from "./progressSync";

describe("cloud progress conflict selection", () => {
  it("compares crossword progress across timestamp, optional field, and set ordering differences", () => {
    const saved = crosswordCloudRecord({
      schemaVersion: 1, puzzleId: "puzzle-id", date: "2026-08-02", size: 9,
      entries: [["A", null]], startedAt: "2026-08-02T10:00:00.000Z", completedAt: null,
      completedClueIds: [1, 2], hintedClueIds: [3, 4], hintsUsed: 2, releaseDateScore: 1,
      updatedAt: "2026-08-02T11:00:00.000Z"
    });
    const cloud = {
      ...saved,
      client_updated_at: "2026-08-02T12:00:00.000Z",
      payload: { ...saved.payload, completedAt: undefined, isWeekly: false,
        completedClueIds: [2, 1], hintedClueIds: [4, 3], gaveUpRevealedCells: [], updatedAt: undefined }
    };
    expect(progressMatches(saved, cloud)).toBe(true);
    expect(progressMatches(saved, { ...cloud, payload: { ...cloud.payload, entries: [["A", "B"]] } })).toBe(false);
  });

  it.each(["daily", "weekly"] as const)("keeps distinct hints from both %s grids through retries", kind => {
    const phone = crosswordCloudRecord({
      schemaVersion: 1, puzzleId: "shared", date: "2026-12-06", size: kind === "weekly" ? 13 : 9,
      startedAt: "2026-12-06T10:00:00Z", completedAt: null, entries: [[null, null]],
      completedClueIds: [], hintedClueIds: [1, 2], hintsUsed: 2, releaseDateScore: 0
    }, kind);
    const web = crosswordCloudRecord({ ...phone.payload, entries: [["A", null]], hintedClueIds: [2, 3] }, kind);
    const merged = chooseBestProgress(phone, web);
    expect(merged.payload).toMatchObject({ entries: web.payload.entries, hintedClueIds: [1, 2, 3], hintsUsed: 3 });
    expect(chooseBestProgress(web, phone)).toEqual(merged);
    expect(chooseBestProgress(merged, phone)).toEqual(merged);

    const legacy = { ...phone, payload: { ...phone.payload, hintsUsed: 5, hintedClueIds: [] } };
    expect(chooseBestProgress(merged, legacy).payload).toMatchObject({ hintedClueIds: [1, 2, 3], hintsUsed: 5 });
  });

  it.each(["daily", "weekly"] as const)("uploads a %s crossword reveal as gave_up and keeps it terminal against stale unfinished progress", kind => {
    const payload = {
      schemaVersion: 1 as const, puzzleId: "revealed", date: "2026-08-02", size: kind === "weekly" ? 13 : 9,
      entries: [["A", "B"]], completedClueIds: [0], hintedClueIds: [], hintsUsed: 0,
      startedAt: "2026-08-02T10:00:00Z", completedAt: "2026-08-02T11:00:00Z",
      gaveUpAt: "2026-08-02T11:00:00Z", gaveUpScore: 2, releaseDateScore: 2,
      gaveUpRevealedCells: ["0,1"], isWeekly: kind === "weekly"
    };
    const revealed = crosswordCloudRecord(payload, kind);
    expect(revealed).toMatchObject({ status: "gave_up", release_score: 2, payload });
    const stale = crosswordCloudRecord({ ...payload, completedAt: null, gaveUpAt: null, completedClueIds: [], entries: [["A", null]] }, kind);
    expect(chooseBestProgress(revealed, stale).payload).toMatchObject({ gaveUpAt: payload.gaveUpAt, releaseDateScore: 2 });
    expect(chooseBestProgress(stale, revealed).status).toBe("gave_up");
  });

  it("uploads a Backword give-up without discarding its partial guesses or marking it solved", () => {
    expect(backwordCloudRecord({ schemaVersion: 1, date: "2026-08-02", guesses: ["BOTTLE"], outcome: "failed", completedAt: "2026-08-02T11:00:00Z" }))
      .toMatchObject({ status: "failed", release_score: 0, payload: { guesses: ["BOTTLE"], outcome: "failed" } });
  });
  it("keeps a solved result over an in-progress result", () => {
    const inProgress = {
      game_type: "backword" as const,
      content_key: "2026-08-06",
      release_date: "2026-08-06",
      schema_version: 1,
      status: "in_progress" as const,
      progress_rank: 4,
      release_score: 0,
      client_updated_at: "2026-08-06T11:00:00.000Z",
      payload: { source: "device" }
    };
    const solved = { ...inProgress, status: "solved" as const, progress_rank: 3, release_score: 3, payload: { source: "cloud" } };

    expect(chooseBestProgress(inProgress, solved).payload.source).toBe("cloud");
  });

  it("uses the higher solved release score before timestamp", () => {
    const first = {
      game_type: "backword" as const,
      content_key: "2026-08-06",
      release_date: "2026-08-06",
      schema_version: 1,
      status: "solved" as const,
      progress_rank: 4,
      release_score: 2,
      client_updated_at: "2026-08-06T12:00:00.000Z",
      payload: { source: "first" }
    };
    const second = { ...first, release_score: 4, client_updated_at: "2026-08-06T11:00:00.000Z", payload: { source: "second" } };

    expect(chooseBestProgress(first, second).payload.source).toBe("second");
  });

  it("uses the shared crossword release-score snapshot", () => {
    const record = crosswordCloudRecord({
      schemaVersion: 1,
      puzzleId: "ios-puzzle-id",
      date: "2026-08-12",
      size: 9,
      entries: Array.from({ length: 9 }, () => Array(9).fill(null)),
      completedClueIds: [1, 2, 3],
      hintedClueIds: [],
      hintsUsed: 0,
      startedAt: "2026-08-12T09:00:00.000Z",
      completedAt: null,
      releaseDateScore: 3,
      updatedAt: "2026-08-12T10:00:00.000Z"
    });

    expect(record.content_key).toBe("ios-puzzle-id");
    expect(record.release_score).toBe(3);
  });

  it("does not award Backword points for an archive completion", () => {
    const record = backwordCloudRecord({
      schemaVersion: 1,
      date: "2026-08-28",
      guesses: ["TWIRLL", "SPIRAL"],
      outcome: "won",
      completedAt: "2026-08-31T08:27:07.234Z",
      updatedAt: "2026-08-31T08:27:07.235Z"
    });

    expect(record.status).toBe("solved");
    expect(record.release_score).toBe(0);
  });

  it("marks browser weekly payloads as the iOS-compatible weekly game type", () => {
    const record = crosswordCloudRecord({
      schemaVersion: 1,
      puzzleId: "weekly-puzzle-id",
      date: "2026-08-09",
      size: 13,
      entries: Array.from({ length: 13 }, () => Array(13).fill(null)),
      completedClueIds: [1],
      hintedClueIds: [1],
      hintsUsed: 1,
      startedAt: "2026-08-09T09:00:00.000Z",
      completedAt: null,
      releaseDateScore: 1,
      totalClues: 35,
      isWeekly: true,
      updatedAt: "2026-08-09T10:00:00.000Z"
    }, "weekly");

    expect(record.game_type).toBe("weekly_crossword");
    expect(record.payload).toMatchObject({ isWeekly: true, hintedClueIds: [1], hintsUsed: 1, totalClues: 35 });
  });
});
