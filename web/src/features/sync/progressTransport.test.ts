import { beforeEach, describe, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ getSession: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock("../../lib/supabase", () => ({ supabase: { auth: { getSession: api.getSession }, from: api.from, rpc: api.rpc } }));
import { backwordCloudRecord, fetchCloudProgress, fetchGameProgress, migrateProgress, queueAndSync, refreshAccountProgress } from "./progressSync";

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  api.getSession.mockResolvedValue({ data: { session: { user: { id: "alice" }, access_token: "alice-token" } }, error: null });
});
describe("migration transport account binding", () => {
  it("reads every page of long histories with an explicit account and pinned token", async () => {
    const query = { eq: vi.fn(), setHeader: vi.fn(), order: vi.fn(), range: vi.fn() };
    query.eq.mockReturnValue(query); query.setHeader.mockReturnValue(query); query.order.mockReturnValue(query);
    query.range.mockResolvedValueOnce({ data: Array(500).fill({ game_type: "backword" }), error: null, count: 501 }).mockResolvedValueOnce({ data: [{ game_type: "backword" }], error: null, count: 501 });
    api.from.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    expect(await fetchCloudProgress("backword", "alice")).toHaveLength(501);
    expect(query.eq).toHaveBeenCalledWith("user_id", "alice");
    expect(query.setHeader).toHaveBeenCalledWith("Authorization", "Bearer alice-token");
    expect(query.range.mock.calls).toEqual([[0, 499], [500, 999]]);
  });
  it("does not upload a queued record while a different account is signed in", async () => {
    api.getSession.mockResolvedValue({ data: { session: { user: { id: "bob" }, access_token: "bob-token" } }, error: null });
    expect(await queueAndSync("alice", { game_type: "backword", content_key: "2026-10-29", release_date: "2026-10-29", schema_version: 1, status: "in_progress", progress_rank: 1, release_score: 0, client_updated_at: "2026-10-29T00:00:00Z", payload: {} })).toBe(false);
    expect(api.rpc).not.toHaveBeenCalled();
  });
  it("does not skip rows when the backend row cap is smaller than the requested page", async () => {
    const query = { eq: vi.fn(), setHeader: vi.fn(), order: vi.fn(), range: vi.fn() };
    query.eq.mockReturnValue(query); query.setHeader.mockReturnValue(query); query.order.mockReturnValue(query);
    query.range.mockResolvedValueOnce({ data: [{ content_key: "one" }], error: null, count: 3 })
      .mockResolvedValueOnce({ data: [{ content_key: "two" }, { content_key: "three" }], error: null, count: 3 });
    api.from.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    expect(await fetchCloudProgress("backword", "alice")).toHaveLength(3);
    expect(query.range.mock.calls).toEqual([[0, 499], [1, 500]]);
  });

  it("never copies the new account's cloud records into a stale account cache", async () => {
    api.getSession.mockResolvedValue({ data: { session: { user: { id: "bob" }, access_token: "bob-token" } }, error: null });
    const apply = vi.fn(); const remove = vi.fn();
    await expect(migrateProgress("alice", "backword", [], [], apply, remove)).rejects.toThrow("same account");
    expect(apply).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(api.from).not.toHaveBeenCalled();
  });

  it("requests just the opened game, pinned to the active account and route lifetime", async () => {
    const record = { game_type: "weekly_crossword", content_key: "weekly-id" };
    const query = { eq: vi.fn(), setHeader: vi.fn(), limit: vi.fn(), abortSignal: vi.fn() };
    query.eq.mockReturnValue(query); query.setHeader.mockReturnValue(query); query.limit.mockReturnValue(query);
    query.abortSignal.mockResolvedValue({ data: [record], error: null });
    api.from.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    const controller = new AbortController();

    expect(await fetchGameProgress("alice", "weekly_crossword", "weekly-id", controller.signal)).toEqual(record);
    expect(query.eq.mock.calls).toEqual([["user_id", "alice"], ["game_type", "weekly_crossword"], ["content_key", "weekly-id"]]);
    expect(query.setHeader).toHaveBeenCalledWith("Authorization", "Bearer alice-token");
    expect(query.limit).toHaveBeenCalledWith(1);
    expect(query.abortSignal).toHaveBeenCalledWith(controller.signal);

    query.abortSignal.mockImplementationOnce(async () => {
      controller.abort();
      return { data: [record], error: null };
    });
    expect(await fetchGameProgress("alice", "weekly_crossword", "weekly-id", controller.signal)).toBeNull();
  });

  it("uploads only changed local saves and applies the server's resolved progress", async () => {
    const makeRecord = (date: string, guesses: string[], updatedAt = "2026-10-29T10:00:00.000Z") =>
      backwordCloudRecord({ schemaVersion: 1, date, guesses, updatedAt, outcome: "inProgress", completedAt: null });
    const unchanged = makeRecord("2026-10-27", ["PLANET"]);
    const cloudOnly = makeRecord("2026-10-28", ["GARDEN"]);
    const old = makeRecord("2026-10-29", ["CASTLE"]);
    const edited = makeRecord("2026-10-29", ["CASTLE", "MARKET"]);
    const canonical = { ...makeRecord("2026-10-29", ["CASTLE", "MARKET", "SPRING"]), user_id: "alice" };
    const query = { eq: vi.fn(), setHeader: vi.fn(), order: vi.fn(), range: vi.fn() };
    query.eq.mockReturnValue(query); query.setHeader.mockReturnValue(query); query.order.mockReturnValue(query);
    query.range.mockResolvedValue({ data: [unchanged, cloudOnly, old], error: null, count: 3 });
    api.from.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    api.rpc.mockReturnValue({ setHeader: vi.fn().mockResolvedValue({ data: canonical, error: null }) });
    const apply = vi.fn();

    await refreshAccountProgress("alice", "backword", () => [
      { ...unchanged, client_updated_at: "2026-10-30T10:00:00.000Z",
        payload: { ...unchanged.payload, updatedAt: "2026-10-30T10:00:00.000Z", clueRevealed: true } },
      edited
    ], apply);

    expect(api.rpc).toHaveBeenCalledExactlyOnceWith("merge_game_progress", expect.objectContaining({ p_content_key: edited.content_key }));
    expect(query.range).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls.flat()).toEqual([unchanged, cloudOnly, canonical]);
  });

  it("keeps guest saves for retry when an account upload fails", async () => {
    const record = backwordCloudRecord({
      schemaVersion: 1, date: "2026-10-29", guesses: ["CASTLE"], outcome: "inProgress", completedAt: null
    });
    const query = { eq: vi.fn(), setHeader: vi.fn(), order: vi.fn(), range: vi.fn() };
    query.eq.mockReturnValue(query); query.setHeader.mockReturnValue(query); query.order.mockReturnValue(query);
    query.range.mockResolvedValue({ data: [], error: null, count: 0 });
    api.from.mockReturnValue({ select: vi.fn().mockReturnValue(query) });
    api.rpc.mockReturnValue({ setHeader: vi.fn().mockResolvedValue({ data: null, error: new Error("Offline") }) });
    const remove = vi.fn();
    const apply = vi.fn();

    await expect(migrateProgress("alice", "backword", [record], [], apply, remove)).rejects.toThrow("Offline");
    expect(apply).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

});
