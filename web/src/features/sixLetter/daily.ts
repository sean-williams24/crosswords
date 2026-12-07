import { supabase } from "../../lib/supabase";
import { isLocalDateString } from "../backword/date";
import { storageKeys } from "../sync/progressQueue";
import { attemptLimit } from "./round";

export type DeducePuzzle = { date: string; answer: string };
export type DeduceProgress = { schemaVersion: 1; date: string; guesses: string[]; updatedAt: string };
type SavedProgress = { progress: DeduceProgress; pending: boolean };

const sixLetters = /^[A-Z]{6}$/;
const prefix = (id: string | undefined) => `intervls:deduce:v1:${id ?? "guest"}:`;
const puzzleKey = (date: string) => `intervls:deduce:v1:puzzle:${date}`;
const progressKey = (id: string | undefined, date: string) => `${prefix(id)}progress:${date}`;

function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* Play can continue when browser storage is unavailable. */ }
}

export function decodeProgress(value: unknown, date: string): DeduceProgress | null {
  if (!value || typeof value !== "object") return null;
  const { date: savedDate, guesses, schemaVersion, updatedAt } = value as Partial<DeduceProgress>;
  if (savedDate !== date || schemaVersion !== 1 || typeof updatedAt !== "string"
      || !Number.isFinite(Date.parse(updatedAt)) || !Array.isArray(guesses)
      || guesses.length < 1 || guesses.length > attemptLimit || new Set(guesses).size !== guesses.length
      || !guesses.every((guess) => typeof guess === "string" && sixLetters.test(guess))) return null;
  return { schemaVersion, date, guesses, updatedAt };
}

export function cachedDeducePuzzle(date: string): DeducePuzzle | null {
  const value = read<DeducePuzzle>(puzzleKey(date));
  return value?.date === date && typeof value.answer === "string" && sixLetters.test(value.answer) ? value : null;
}

export function cachedDeduceProgress(account: string | undefined, date: string): DeduceProgress | null {
  return decodeProgress(read<SavedProgress>(progressKey(account, date))?.progress, date);
}

export async function loadDeducePuzzle(date: string, signal: AbortSignal): Promise<DeducePuzzle | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from("deduce_puzzles").select("date,answer").eq("date", date).abortSignal(signal).maybeSingle();
  if (error) throw error;
  signal.throwIfAborted();
  const puzzle = data?.date === date && typeof data.answer === "string" && sixLetters.test(data.answer) ? data as DeducePuzzle : null;
  write(puzzleKey(date), puzzle);
  return puzzle;
}

export function saveDeduceProgress(account: string | undefined, date: string, guesses: string[]): DeduceProgress {
  const progress: DeduceProgress = { schemaVersion: 1, date, guesses, updatedAt: new Date().toISOString() };
  write(progressKey(account, date), { progress, pending: account !== undefined } satisfies SavedProgress);
  return progress;
}

export async function syncDeduceProgress(account: string, date: string, submitted?: DeduceProgress) {
  if (!supabase) return cachedDeduceProgress(account, date);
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
    return cachedDeduceProgress(account, date);
  }
  if (resolved) write(key, { progress: resolved, pending: false } satisfies SavedProgress);
  return resolved ?? cachedDeduceProgress(account, date);
}

export async function retryPreviousDeduceSaves(account: string, today: string) {
  const keyPrefix = `${prefix(account)}progress:`;
  let keys: string[];
  try { keys = storageKeys(localStorage); } catch { return; }
  for (const key of keys) {
    if (!key.startsWith(keyPrefix) || !read<SavedProgress>(key)?.pending) continue;
    const date = key.slice(keyPrefix.length);
    if (isLocalDateString(date) && date < today) {
      await syncDeduceProgress(account, date).catch(() => undefined);
    }
  }
}
