import { createBackwordStorage } from "../backword/storage";
import { createAnagramStorage } from "../anagram/storage";
import { createMidwordStorage } from "../midword/storage";
import { createCrosswordStorage } from "../crossword/storage";
import { cachedDeduceHistory, type DeduceHistoryEntry } from "../sixLetter/daily";
import { anagramCloudRecord, midwordCloudRecord, backwordCloudRecord, crosswordCloudRecord, type CloudRecord } from "../sync/progressSync";

export type LocalProfileRecords = {
  backword: CloudRecord<unknown>[];
  dailyCrossword: CloudRecord<unknown>[];
  weeklyCrossword: CloudRecord<unknown>[];
  anagram: CloudRecord<unknown>[];
  midword: CloudRecord<unknown>[];
  deduce: DeduceHistoryEntry[];
};

/**
 * Builds the same account-scoped record set used by Player Stats. Keeping
 * this local means a just-completed game is reflected before cloud sync ends.
 */
export function loadLocalProfileRecords(userId?: string): LocalProfileRecords {
  const backwordStorage = createBackwordStorage(window.localStorage, { userId });
  const anagramStorage = createAnagramStorage(window.localStorage, { userId });
  const dailyCrosswordStorage = createCrosswordStorage(window.localStorage, { userId });
  const weeklyCrosswordStorage = createCrosswordStorage(window.localStorage, {
    kind: "weekly",
    userId
  });

  return {
    backword: backwordStorage.loadAllProgress().map(backwordCloudRecord),
    anagram: anagramStorage.loadAllProgress().map(anagramCloudRecord),
    midword: createMidwordStorage(window.localStorage, { userId }).loadAllProgress().map(midwordCloudRecord),
    deduce: cachedDeduceHistory(userId),
    dailyCrossword: dailyCrosswordStorage.loadAllProgress().map((progress) => crosswordCloudRecord(progress)),
    weeklyCrossword: weeklyCrosswordStorage.loadAllProgress().map((progress) => crosswordCloudRecord(progress, "weekly"))
  };
}
