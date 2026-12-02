import { createAnagramStorage } from "../anagram/storage";
import { createBackwordStorage } from "../backword/storage";
import { createCrosswordStorage } from "../crossword/storage";
import { clearRestoredDailyAttempt } from "../home/dailyChallenge";
import { createMidwordStorage } from "../midword/storage";
import { canRestoreGameProgress, gameProgressRestored, type GameProgressScope } from "../sync/gameProgressActivity";
import { canMigrateGuestProgress, clearGuestMigrationOwnerIfEmpty } from "../sync/guestMigration";
import {
  anagramCloudRecord, backwordCloudRecord, chooseBestProgress, crosswordCloudRecord, fetchCloudProgress, fetchGameProgress,
  flushSyncQueue, midwordCloudRecord, progressMatches, refreshAccountProgress, type CloudGameType, type CloudRecord
} from "../sync/progressSync";

type GameStorage<T> = {
  loadSavedProgress: (key: string) => T | null;
  loadAllProgress: () => T[];
  replaceProgress: (progress: T) => void;
  replaceProgressBatch: (updates: T[]) => void;
  deleteProgress: (key: string) => void;
};

function sameSave(first: CloudRecord<unknown> | undefined, second: CloudRecord<unknown> | undefined) {
  if (!first || !second) return first === second;
  return Date.parse(first.client_updated_at) === Date.parse(second.client_updated_at) && progressMatches(first, second);
}

function gameSync<T>(
  userId: string,
  gameType: CloudGameType,
  createStorage: (userId?: string) => GameStorage<T>,
  toRecord: (progress: T) => CloudRecord<T>
) {
  const storage = createStorage(userId);
  const loadRecord = (key: string) => {
    const progress = storage.loadSavedProgress(key);
    return progress === null ? undefined : toRecord(progress);
  };
  const publishRestore = (record: CloudRecord<T>, local: CloudRecord<T> | undefined) => {
    if (gameType !== "weekly_crossword" && record.status !== "in_progress" && (!local || local.status === "in_progress")) {
      clearRestoredDailyAttempt(gameType === "daily_crossword" ? "crossword" : gameType, `${userId}:${record.release_date}`);
    }
    gameProgressRestored({ userId, gameType, contentKey: record.content_key });
  };
  const restore = (remote: CloudRecord<T>, local: CloudRecord<T> | undefined) => {
    const contentKey = remote.content_key;
    const scope = { userId, gameType, contentKey };
    if (!canRestoreGameProgress(scope) || sameSave(remote, local)) return;
    storage.replaceProgress(remote.payload);
    publishRestore(remote, local);
  };
  return {
    async refreshOpened(contentKey: string, signal: AbortSignal) {
      const remote = await fetchGameProgress<T>(userId, gameType, contentKey, signal);
      if (!remote || signal.aborted) return;
      const local = loadRecord(contentKey);
      const winner = !local || progressMatches(local, remote) ? remote : chooseBestProgress(remote, local);
      restore(winner, local);
    },
    async refreshAccount(includeGuest: boolean) {
      const guest = includeGuest ? createStorage() : undefined;
      let snapshot = new Map<string, CloudRecord<T>>();
      const resolved: CloudRecord<T>[] = [];
      try {
        await refreshAccountProgress(userId, gameType, () => {
          const records = storage.loadAllProgress().map(toRecord);
          snapshot = new Map(records.map((record) => [record.content_key, record]));
          return records;
        }, (record) => { resolved.push(record); }, guest?.loadAllProgress().map(toRecord),
        (record) => guest?.deleteProgress(record.content_key));
      } finally {
        if (resolved.length > 0) {
          const current = new Map(storage.loadAllProgress().map((progress) => {
            const record = toRecord(progress);
            return [record.content_key, record];
          }));
          const updates = resolved.filter((record) => {
            const scope = { userId, gameType, contentKey: record.content_key };
            const local = current.get(record.content_key);
            return canRestoreGameProgress(scope) && sameSave(local, snapshot.get(record.content_key)) && !sameSave(record, local);
          });
          if (updates.length > 0) {
            storage.replaceProgressBatch(updates.map((record) => record.payload));
            for (const record of updates) publishRestore(record, current.get(record.content_key));
          }
        }
      }
    }
  };
}

function accountGames(userId: string) {
  const storage = window.localStorage;
  return {
    backword: gameSync(userId, "backword", (id) => createBackwordStorage(storage, { userId: id }), backwordCloudRecord),
    anagram: gameSync(userId, "anagram", (id) => createAnagramStorage(storage, { userId: id }), anagramCloudRecord),
    midword: gameSync(userId, "midword", (id) => createMidwordStorage(storage, { userId: id }), midwordCloudRecord),
    daily_crossword: gameSync(userId, "daily_crossword", (id) => createCrosswordStorage(storage, { userId: id }), crosswordCloudRecord),
    weekly_crossword: gameSync(userId, "weekly_crossword", (id) => createCrosswordStorage(storage, { kind: "weekly", userId: id }),
      (progress) => crosswordCloudRecord(progress, "weekly"))
  };
}

export function refreshOpenedGame({ userId, gameType, contentKey }: GameProgressScope, signal: AbortSignal) {
  return accountGames(userId)[gameType].refreshOpened(contentKey, signal);
}

const accountSyncRequests = new Map<string, Promise<void>>();

export function syncPlayerProgress(userId: string) {
  const existing = accountSyncRequests.get(userId);
  if (existing) return existing;
  const request = (async () => {
    const includeGuest = canMigrateGuestProgress(window.localStorage, userId);
    const queueFlushed = await flushSyncQueue(userId);
    const results = await Promise.allSettled(Object.values(accountGames(userId)).map((game) => game.refreshAccount(includeGuest)));
    if (includeGuest) clearGuestMigrationOwnerIfEmpty(window.localStorage);
    const failure = results.find((result) => result.status === "rejected");
    if (failure) throw failure.reason;
    if (queueFlushed === false) throw new Error("Some game uploads are still queued.");
  })().finally(() => { accountSyncRequests.delete(userId); });
  accountSyncRequests.set(userId, request);
  return request;
}

export async function refreshPlayerProgress(userId: string) {
  await syncPlayerProgress(userId);
  const [backword, anagram, dailyCrossword, weeklyCrossword, midword] = await Promise.all([
    fetchCloudProgress("backword", userId),
    fetchCloudProgress("anagram", userId),
    fetchCloudProgress("daily_crossword", userId),
    fetchCloudProgress("weekly_crossword", userId),
    fetchCloudProgress("midword", userId)
  ]);
  return { backword, anagram, dailyCrossword, weeklyCrossword, midword };
}
