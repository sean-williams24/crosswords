import { supabase } from "../../lib/supabase";
import { isLocalDateString, localDateString } from "../backword/date";
import { storageKeys } from "../sync/progressQueue";
import { attemptLimit, decifrPoints } from "./round";

export type DecifrPuzzle = { date: string; answer: string };
export type DecifrProgress = { schemaVersion: 1; date: string; guesses: string[]; updatedAt: string };
type SavedProgress = { progress: DecifrProgress; pending: boolean };
export type DecifrHistoryEntry = { date: string; score: number | null; updatedAt: number | null; guessCount?: number | null };
export const decifrHistoryChanged = "intervls:decifr-history-changed";

const sixLetters = /^[A-Z]{6}$/;
const firstDecifrIssueDate = "2026-12-07";
// Keep existing saves and pending uploads under their original storage keys.
const prefix = (id: string | undefined) => `intervls:deduce:v1:${id ?? "guest"}:`;
const puzzleKey = (date: string) => `intervls:deduce:v1:puzzle:${date}`;
const progressKey = (id: string | undefined, date: string) => `${prefix(id)}progress:${date}`;
const historyKey = (id: string | undefined) => `${prefix(id)}history`;
const archiveHistoryKey = (id: string | undefined, month: string) => `${prefix(id)}archive-history:${month}`;
const archiveMonthsKey = "intervls:deduce:v1:archive-months";
const archiveMonthKey = (month: string) => `intervls:deduce:v1:archive-month:${month}`;

export function decifrIssueNumber(date: string): number | null {
  if (!isLocalDateString(date) || date < firstDecifrIssueDate) return null;
  // Date-only strings parse at UTC midnight, so daylight saving doesn't affect the day count.
  return 1 + (Date.parse(date) - Date.parse(firstDecifrIssueDate)) / 86_400_000;
}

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

export function cachedDecifrHistory(account: string | undefined, archiveMonth?: string): DecifrHistoryEntry[] {
  const saved = read<DecifrHistoryEntry[]>(historyKey(account));
  const history = new Map((Array.isArray(saved) ? saved : []).map((entry) => [entry.date, entry]));
  const archive = archiveMonth ? read<DecifrHistoryEntry[]>(archiveHistoryKey(account, archiveMonth)) : null;
  for (const entry of Array.isArray(archive) ? archive : []) {
    const recent = history.get(entry.date);
    history.set(entry.date, recent ? preferredHistoryEntry(recent, entry) : entry);
  }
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
  return decifrPuzzleHistoryEntry(puzzle, cachedDecifrProgress(account, date), cloud);
}

export function decifrPuzzleHistoryEntry(puzzle: DecifrPuzzle, progress: DecifrProgress | null, cloud?: DecifrHistoryEntry): DecifrHistoryEntry {
  const existing = cloud ?? { date: puzzle.date, score: null, updatedAt: null };
  if (!progress) return existing;
  const guessCount = progress.guesses.length;
  const score = progress.guesses.at(-1) === puzzle.answer ? decifrPoints(guessCount)
    : guessCount === attemptLimit ? 0 : null;
  const updatedAt = Date.parse(progress.updatedAt) / 1000;
  return preferredHistoryEntry(existing, { date: puzzle.date, score, updatedAt, guessCount });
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

export async function loadDecifrArchiveMonths(): Promise<string[]> {
  const today = localDateString();
  try {
    if (!supabase) throw new Error("Decifr archive is unavailable right now.");
    const months = new Set<string>();
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase.from("deduce_puzzles").select("date")
        .lte("date", today).order("date", { ascending: false }).range(offset, offset + pageSize - 1);
      if (error) throw error;
      for (const row of data) {
        if (isLocalDateString(row.date)) months.add(row.date.slice(0, 7));
      }
      if (data.length < pageSize) break;
    }
    const releasedMonths = [...months];
    write(archiveMonthsKey, releasedMonths);
    return releasedMonths;
  } catch (error) {
    const cached = read<string[]>(archiveMonthsKey);
    if (Array.isArray(cached)) return cached.filter((month) => month <= today.slice(0, 7));
    throw error;
  }
}

function nextDecifrMonthStart(start: string) {
  const nextMonth = new Date(`${start}T12:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  return nextMonth.toISOString().slice(0, 10);
}

export async function refreshDecifrArchiveHistory(account: string | undefined, month: string, signal: AbortSignal) {
  const start = `${month}-01`;
  if (!isLocalDateString(start)) throw new Error("Invalid Decifr month.");
  if (!supabase || !account) return;
  const { data, error } = await supabase.from("game_progress")
    .select("content_key,status,progress_rank,client_updated_at")
    .eq("user_id", account).eq("game_type", "deduce")
    .gte("content_key", start).lt("content_key", nextDecifrMonthStart(start))
    .abortSignal(signal);
  if (error) throw error;
  signal.throwIfAborted();
  const entries: DecifrHistoryEntry[] = data.map((row) => ({
    date: row.content_key,
    score: row.status === "solved" ? decifrPoints(row.progress_rank) : row.status === "failed" ? 0 : null,
    guessCount: row.progress_rank,
    updatedAt: Date.parse(row.client_updated_at) / 1000
  }));
  write(archiveHistoryKey(account, month), entries);
}

export async function loadDecifrArchiveMonth(month: string): Promise<DecifrPuzzle[]> {
  const start = `${month}-01`;
  if (!isLocalDateString(start)) throw new Error("Invalid Decifr month.");
  const today = localDateString();
  if (start > today) return [];
  try {
    if (!supabase) throw new Error("This Decifr month is unavailable right now.");
    const { data, error } = await supabase.from("deduce_puzzles").select("date,answer")
      .gte("date", start).lt("date", nextDecifrMonthStart(start))
      .lte("date", today).order("date", { ascending: false });
    if (error) throw error;
    const puzzles: DecifrPuzzle[] = data.filter((row) => isLocalDateString(row.date)
      && typeof row.answer === "string" && sixLetters.test(row.answer));
    const changed = puzzles.filter((puzzle) => cachedDecifrPuzzle(puzzle.date)?.answer !== puzzle.answer);
    for (const puzzle of changed) write(puzzleKey(puzzle.date), puzzle);
    write(archiveMonthKey(month), puzzles.map(({ date }) => date));
    if (changed.length) window.dispatchEvent(new Event(decifrHistoryChanged));
    return puzzles;
  } catch (error) {
    const dates = read<string[]>(archiveMonthKey(month));
    if (Array.isArray(dates)) return dates.flatMap((date) => {
      const puzzle = date <= today ? cachedDecifrPuzzle(date) : null;
      return puzzle ? [puzzle] : [];
    });
    throw error;
  }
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
