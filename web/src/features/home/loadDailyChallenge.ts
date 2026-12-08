import { createAnagramStorage } from "../anagram/storage";
import { createBackwordStorage } from "../backword/storage";
import { createCrosswordStorage } from "../crossword/storage";
import { createMidwordStorage } from "../midword/storage";
import { cachedDecifrHistoryEntry } from "../sixLetter/daily";
import { dailyChallenge } from "./dailyChallenge";

export function loadDailyChallenge(date: string, userId?: string, now = new Date()) {
  const storage = window.localStorage;
  const crossword = createCrosswordStorage(storage, { userId });
  return dailyChallenge(date, {
    backword: createBackwordStorage(storage, { userId }).loadProgress(date),
    crossword: crossword.loadProgressForDate(date),
    puzzle: crossword.loadCachedPuzzle(date),
    anagram: createAnagramStorage(storage, { userId }).loadSavedProgress(date),
    midword: createMidwordStorage(storage, { userId }).loadProgress(date),
    decifr: cachedDecifrHistoryEntry(userId, date)
  }, now);
}
