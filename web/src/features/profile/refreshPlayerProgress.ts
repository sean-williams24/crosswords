import { createAnagramStorage } from "../anagram/storage";
import { createBackwordStorage } from "../backword/storage";
import { createCrosswordStorage } from "../crossword/storage";
import { createMidwordStorage } from "../midword/storage";
import { anagramCloudRecord, backwordCloudRecord, crosswordCloudRecord, fetchCloudProgress, midwordCloudRecord, refreshAccountProgress } from "../sync/progressSync";

export async function syncPlayerProgress(userId: string) {
  const backwordStorage = createBackwordStorage(window.localStorage, { userId });
  const anagramStorage = createAnagramStorage(window.localStorage, { userId });
  const midwordStorage = createMidwordStorage(window.localStorage, { userId });
  const crosswordStorage = createCrosswordStorage(window.localStorage, { userId });
  const weeklyStorage = createCrosswordStorage(window.localStorage, { kind: "weekly", userId });
  await Promise.all([
    refreshAccountProgress(
      userId,
      "backword",
      backwordStorage.loadAllProgress().map(backwordCloudRecord),
      (record) => backwordStorage.replaceProgress(record.payload)
    ),
    refreshAccountProgress(userId, "anagram", anagramStorage.loadAllProgress().map(anagramCloudRecord),
      (record) => anagramStorage.replaceProgress(record.payload)),
    refreshAccountProgress(userId, "midword", midwordStorage.loadAllProgress().map(midwordCloudRecord),
      (record) => midwordStorage.replaceProgress(record.payload)),
    refreshAccountProgress(
      userId,
      "daily_crossword",
      crosswordStorage.loadAllProgress().map((progress) => crosswordCloudRecord(progress)),
      (record) => crosswordStorage.replaceProgress(record.payload)
    ),
    refreshAccountProgress(
      userId,
      "weekly_crossword",
      weeklyStorage.loadAllProgress().map((progress) => crosswordCloudRecord(progress, "weekly")),
      (record) => weeklyStorage.replaceProgress(record.payload)
    )
  ]);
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
