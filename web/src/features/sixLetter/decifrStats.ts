import { localDateOffset } from "../backword/date";
import type { BackwordStats } from "../backword/types";
import { ratingWindowDays } from "../profile/profileRating";
import type { DecifrHistoryEntry } from "./daily";

export function decifrStreak(history: DecifrHistoryEntry[], today: string): number {
  const scores = new Map(history.map(({ date, score }) => [date, score]));
  const todayScore = scores.get(today);
  if (todayScore === 0) return 0;
  let date = todayScore ? today : localDateOffset(today, -1);
  let streak = 0;
  while ((scores.get(date) ?? 0) > 0) {
    streak += 1;
    date = localDateOffset(date, -1);
  }
  return streak;
}

export function buildDecifrStats(entries: DecifrHistoryEntry[], today: string): BackwordStats {
  const byDate = new Map(entries.map((entry) => [entry.date, entry]));
  const completed = [...byDate.values()].filter(({ date, score }) => date <= today && score !== null);
  const wins = completed.filter(({ score }) => (score ?? 0) > 0)
    .sort((first, second) => first.date.localeCompare(second.date));
  const guessDistribution: Record<number, number> = {};
  let longestStreak = 0;
  let streak = 0;
  let previousDate: string | undefined;
  for (const { date, guessCount } of wins) {
    if (guessCount != null) guessDistribution[guessCount] = (guessDistribution[guessCount] ?? 0) + 1;
    streak = previousDate && localDateOffset(previousDate, 1) === date ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previousDate = date;
  }

  const history = Array.from({ length: ratingWindowDays }, (_, offset) => {
    const date = localDateOffset(today, -offset);
    const entry = byDate.get(date);
    const guessCount = entry?.guessCount ?? null;
    const score = entry?.score ?? 0;
    const outcome = score > 0 ? "solved" : entry?.score === 0 ? "failed" : guessCount ? "inProgress" : "unplayed";
    return { date, isToday: offset === 0, score, guessCount, outcome } as const;
  });
  return {
    gamesPlayed: completed.length,
    gamesWon: wins.length,
    currentStreak: decifrStreak(entries, today),
    longestStreak,
    winRate: completed.length ? Math.round(wins.length / completed.length * 100) : 0,
    guessDistribution,
    rollingScore: history.reduce((sum, row) => sum + row.score, 0),
    history
  };
}
