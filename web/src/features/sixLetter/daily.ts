import { supabase } from "../../lib/supabase";
import { isLocalDateString } from "../backword/date";
import { storageKeys } from "../sync/progressQueue";
import { attemptLimit, decifrPoints } from "./round";

export type DecifrPuzzle = { date: string; answer: string };
export type DecifrProgress = { schemaVersion: 1; date: string; guesses: string[]; updatedAt: string };
type SavedProgress = { progress: DecifrProgress; pending: boolean };
export type DecifrHistoryEntry = { date: string; score: number | null; updatedAt: number | null; guessCount?: number | null };
export const decifrHistoryChanged = "intervls:decifr-history-changed";

const sixLetters = /^[A-Z]{6}$/;
// Keep existing saves and pending uploads under their original storage keys.
const prefix = (id: string | undefined) => `intervls:deduce:v1:${id ?? "guest"}:`;
const puzzleKey = (date: string) => `intervls:deduce:v1:puzzle:${date}`;
const progressKey = (id: string | undefined, date: string) => `${prefix(id)}progress:${date}`;
const historyKey = (id: string | undefined) => `${prefix(id)}history`;

function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* Play can continue when browser storage is unavailable. */ }
}

export function decodeProgress(value: unknown, date: string): DecifrProgress | null {
  if (!value || typeof value !== "object") return null;
  const { date: savedDate, guesses, schemaVersion, updatedAt } = value as Partial<DecifrProgress>;
  if (savedDate !== date || schemaVersion !== 1 || typeof updatedAt !== "string"
      || !Number.isFinite(Date.parse(updatedAt)) || !Array.isArray(guesses)
      || guesses.length < 1 || guesses.length > attemptLimit || new Set(guesses).size !== guesses.length
      || !guesses.every((guess) => typeof guess === "string" && sixLetters.test(guess))) return null;
  return { schemaVersion, date, guesses, updatedAt };
}

export function cachedDecifrPuzzle(date: string): DecifrPuzzle | null {
  const value = read<DecifrPuzzle>(puzzleKey(date));
  return value?.date === date && typeof value.answer === "string" && sixLetters.test(value.answer) ? value : null;
}

export function cachedDecifrProgress(account: string | undefined, date: string): DecifrProgress | null {
  return decodeProgress(read<SavedProgress>(progressKey(account, date))?.progress, date);
}

export function cachedDecifrHistoryEntry(account: string | undefined, date: string): DecifrHistoryEntry | null {
  const saved = read<DecifrHistoryEntry[]>(historyKey(account));
  const cloud = Array.isArray(saved) ? saved.find((entry) => entry.date === date) : undefined;
  return mergeCachedProgress(account, date, cloud);
}

export function cachedDecifrHistory(account: string | undefined): DecifrHistoryEntry[] {
  const saved = read<DecifrHistoryEntry[]>(historyKey(account));
  const history = new Map((Array.isArray(saved) ? saved : []).map((entry) => [entry.date, entry]));
  const puzzlePrefix = puzzleKey("");
  let keys: string[];
  try { keys = storageKeys(localStorage); } catch { return [...history.values()]; }
  for (const key of keys) {
    if (!key.startsWith(puzzlePrefix)) continue;
    const date = key.slice(puzzlePrefix.length);
    if (!isLocalDateString(date)) continue;
    const entry = mergeCachedProgress(account, date, history.get(date));
    if (entry) history.set(date, entry);
  }
  return [...history.values()];
}

function mergeCachedProgress(account: string | undefined, date: string, cloud?: DecifrHistoryEntry): DecifrHistoryEntry | null {
  const puzzle = cachedDecifrPuzzle(date);
  if (!puzzle) return cloud ?? null;
  const existing = cloud ?? { date, score: null, updatedAt: null };
  const progress = cachedDecifrProgress(account, date);
  if (!progress) return existing;
  const guessCount = progress.guesses.length;
  const score = progress.guesses.at(-1) === puzzle.answer ? decifrPoints(guessCount)
    : guessCount === attemptLimit ? 0 : null;
  const updatedAt = Date.parse(progress.updatedAt) / 1000;
  return preferredHistoryEntry(existing, { date, score, updatedAt, guessCount });
}

function preferredHistoryEntry(saved: DecifrHistoryEntry, local: DecifrHistoryEntry): DecifrHistoryEntry {
  const rank = ({ score, guessCount, updatedAt }: DecifrHistoryEntry) => [
    score === null ? 0 : score === 0 ? 1 : 2,
    (score ?? 0) > 0 ? 0 : guessCount ?? 0,
    updatedAt ?? 0
  ];
  const localRank = rank(local);
  const savedRank = rank(saved);
  for (const [index, field] of localRank.entries()) {
    if (field !== savedRank[index]) return field > savedRank[index] ? local : saved;
  }
  return saved.guessCount == null ? local : saved;
}

export async function refreshDecifrHistory(account: string | undefined, today: string, signal: AbortSignal) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc("deduce_rating_history", {
    p_today: today, p_account_id: account ?? null
  }).abortSignal(signal);
  if (error) throw error;
  signal.throwIfAborted();
  write(historyKey(account), data);
}

export async function loadDecifrPuzzle(date: string, signal: AbortSignal): Promise<DecifrPuzzle | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from("deduce_puzzles").select("date,answer").eq("date", date).abortSignal(signal).maybeSingle();
  if (error) throw error;
  signal.throwIfAborted();
  const puzzle = data?.date === date && typeof data.answer === "string" && sixLetters.test(data.answer) ? data as DecifrPuzzle : null;
  const previous = cachedDecifrPuzzle(date);
  write(puzzleKey(date), puzzle);
  if (previous?.answer !== puzzle?.answer) window.dispatchEvent(new Event(decifrHistoryChanged));
  return puzzle;
}

export function saveDecifrProgress(account: string | undefined, date: string, guesses: string[]): DecifrProgress {
  const progress: DecifrProgress = { schemaVersion: 1, date, guesses, updatedAt: new Date().toISOString() };
  write(progressKey(account, date), { progress, pending: account !== undefined } satisfies SavedProgress);
  window.dispatchEvent(new Event(decifrHistoryChanged));
  return progress;
}

export async function syncDecifrProgress(account: string, date: string, submitted?: DecifrProgress) {
  if (!supabase) return cachedDecifrProgress(account, date);
  const key = progressKey(account, date);
  const snapshot = read<SavedProgress>(key);
  const pending = submitted ?? (snapshot?.pending ? decodeProgress(snapshot.progress, date) : null);
  const response = pending
    ? await supabase.rpc("merge_deduce_progress", {
        p_account_id: account, p_date: date, p_guesses: pending.guesses, p_updated_at: pending.updatedAt
      })
    : await supabase.from("game_progress").select("payload")
        .eq("user_id", account).eq("game_type", "deduce").eq("content_key", date).maybeSingle();
  if (response.error) throw response.error;
  const resolved = decodeProgress(pending ? response.data : response.data?.payload, date);
  // A save made while this request was in flight belongs to the next sync.
  if (JSON.stringify(read<SavedProgress>(key)) !== JSON.stringify(snapshot)) {
    return cachedDecifrProgress(account, date);
  }
  if (resolved) {
    write(key, { progress: resolved, pending: false } satisfies SavedProgress);
    if (JSON.stringify(resolved) !== JSON.stringify(snapshot?.progress)) window.dispatchEvent(new Event(decifrHistoryChanged));
  }
  return resolved ?? cachedDecifrProgress(account, date);
}

export async function retryPreviousDecifrSaves(account: string, today: string) {
  const keyPrefix = `${prefix(account)}progress:`;
  let keys: string[];
  try { keys = storageKeys(localStorage); } catch { return; }
  for (const key of keys) {
    if (!key.startsWith(keyPrefix) || !read<SavedProgress>(key)?.pending) continue;
    const date = key.slice(keyPrefix.length);
    if (isLocalDateString(date) && date < today) {
      await syncDecifrProgress(account, date).catch(() => undefined);
    }
  }
}
