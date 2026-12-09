import { describe, expect, it } from 'vitest';
import { dailyChallenge, dailyCompletionActions, dailyGamePaths, maximumDailyPoints, shouldCelebrate, type DailyGame } from './dailyChallenge';
import type { BackwordProgress } from '../backword/types';
import type { CrosswordProgress, CrosswordPuzzle } from '../crossword/types';
import type { AnagramProgress } from '../anagram/engine';
import type { MidwordProgress } from '../midword/engine';

const date = '2026-11-10';
const empty = { backword: null, crossword: null, puzzle: null, anagram: null, midword: null };
describe('daily challenge', () => {
  it('derives partial fills and scores without requiring downloaded puzzles', () => {
    const snapshot = dailyChallenge(date, {
      ...empty,
      backword: { date, guesses: ['ABC', 'DEF'], outcome: 'inProgress', completedAt: null } as BackwordProgress,
      crossword: { date, completedClueIds: [1, 2, 3, 4], totalClues: 8, hintsUsed: 3, releaseDateScore: 0 } as CrosswordProgress,
      anagram: { date, startedAt: '2026-11-10T12:00:00Z', outcome: null, completedAt: null, releaseDateScore: 0 } as AnagramProgress,
      midword: { date, startedAt: '2026-11-10T12:01:05Z', guesses: ['ONE'], completedAt: null, releaseDateScore: 0 } as MidwordProgress,
      decifr: { date, score: null, guessCount: 5, updatedAt: null }
    }, new Date('2026-11-10T12:01:35Z'));
    expect(snapshot.games.map(g => g.game)).toEqual(['decifr', 'backword', 'crossword', 'anagram', 'midword']);
    expect(snapshot.games.map(g => g.fraction)).toEqual([5 / 6, .4, .5, 3 / 7, 1 / 7]);
    expect(snapshot.games[0]).toMatchObject({ state: 'inProgress', detail: '5 of 6 guesses used', points: 0 });
    expect(snapshot.points).toBe(2);
    expect(snapshot.complete).toBe(false);
  });
  it('reserves a gap, favours the cached grid and retains pre-reveal points', () => {
    const crossword = { date, puzzleId: 'p', completedClueIds: [1, 2, 3, 4], totalClues: 3, hintsUsed: 0, releaseDateScore: 5 } as CrosswordProgress;
    const puzzle = { id: 'p', date, clues: Array(10).fill({}) } as CrosswordPuzzle;
    expect(dailyChallenge(date, { ...empty, crossword, puzzle }).games.find(game => game.game === 'crossword')).toMatchObject({ fraction: .4, points: 2 });
    expect(dailyChallenge(date, { ...empty, crossword, puzzle: null }).games.find(game => game.game === 'crossword')?.fraction).toBe(.8);
    expect(dailyChallenge(date, { ...empty, crossword: { ...crossword, gaveUpAt: '2026-11-10T12:00:00Z', gaveUpScore: 2 }, puzzle }).games.find(game => game.game === 'crossword')).toMatchObject({ state: 'finished', won: false, points: 2 });
  });
  it('counts losses as finished and ignores other dates and weekly grids', () => {
    const b = { date, guesses: ['A', 'B', 'C', 'D', 'E'], outcome: 'failed', completedAt: '2026-11-10T12:00:00Z' } as BackwordProgress;
    const m = { date, guesses: ['A'], outcome: 'won', completedAt: b.completedAt, releaseDateScore: 5 } as MidwordProgress;
    const a = { date, startedAt: b.completedAt, outcome: 'gave_up', completedAt: b.completedAt, releaseDateScore: 0 } as AnagramProgress;
    const c = { date, isWeekly: true, completedAt: b.completedAt, completedClueIds: [], hintsUsed: 0, releaseDateScore: 5 } as CrosswordProgress;
    const decifr = { date, score: 0, guessCount: 6, updatedAt: Date.parse(b.completedAt!) / 1000 };
    const result = dailyChallenge(date, { backword: b, crossword: c, anagram: a, midword: m, puzzle: null, decifr });
    expect(result.games.map(g => g.state)).toEqual(['finished', 'finished', 'notStarted', 'finished', 'finished']);
    expect(result.games[0]).toMatchObject({ won: false, points: 0, completedAt: new Date(b.completedAt!).toISOString() });
    expect(result.points).toBe(5);
    expect(dailyChallenge('2026-11-11', { backword: b, crossword: c, anagram: a, midword: m, puzzle: null, decifr }).games.every(g => g.state === 'notStarted')).toBe(true);
  });

  it('requires Decifr to finish the day and awards up to 25 points across five games', () => {
    const completedAt = `${date}T12:00:00Z`;
    const data = {
      ...empty,
      backword: { date, guesses: ['A'], outcome: 'won', completedAt } as BackwordProgress,
      crossword: { date, completedAt, completedClueIds: [], releaseDateScore: 5 } as CrosswordProgress,
      anagram: { date, outcome: 'solved', startedAt: completedAt, completedAt, releaseDateScore: 5 } as AnagramProgress,
      midword: { date, outcome: 'won', completedAt, releaseDateScore: 5 } as MidwordProgress
    };
    expect(dailyChallenge(date, data)).toMatchObject({ complete: false, points: 20 });
    const decifr = { date, score: 5, guessCount: 2, updatedAt: Date.parse(completedAt) / 1000 };
    expect(dailyChallenge(date, { ...data, decifr })).toMatchObject({ complete: true, points: 25 });
    expect(maximumDailyPoints).toBe(25);
  });
});

describe('daily completion actions', () => {
  const available = new Set(Object.keys(dailyGamePaths) as DailyGame[]);

  it('wraps through the lineup and picks an unstarted release before a game in progress', () => {
    const snapshot = dailyChallenge(date, { ...empty,
      backword: { date, guesses: ['CASTLE'], completedAt: null } as BackwordProgress,
      midword: { date, completedAt: `${date}T12:00:00Z` } as MidwordProgress
    });

    expect(dailyCompletionActions(snapshot, 'midword', available)).toEqual(['decifr']);
    expect(dailyCompletionActions(snapshot, 'decifr', available)).toEqual(['crossword']);
    expect(dailyCompletionActions(snapshot, 'midword', new Set(['backword', 'anagram']))).toEqual(['anagram']);
    expect(dailyCompletionActions(snapshot, 'midword', new Set(['backword']))).toEqual(['backword']);
    expect(dailyCompletionActions(snapshot, 'midword', new Set())).toEqual([]);
  });

  it('offers the Archive and Pro Crossword only from the most recent finish', () => {
    const snapshot = dailyChallenge(date, empty);
    snapshot.complete = true;
    snapshot.games.forEach(game => {
      game.state = 'finished';
      game.completedAt = game.game === 'crossword' ? `${date}T13:00:00Z` : `${date}T12:00:00Z`;
    });
    expect(dailyCompletionActions(snapshot, 'crossword', available)).toEqual(['archive', 'proCrossword']);
    expect(dailyCompletionActions(snapshot, 'midword', available)).toEqual([]);
  });
});

it('celebrates only a newly finished local attempt for the same day and account', () => {
  const snapshot = dailyChallenge(date, { ...empty, backword: { date, guesses: ['A'], outcome: 'won', completedAt: '2026-11-10T12:00:01Z' } as BackwordProgress });
  snapshot.games.forEach(g => { g.state = 'finished'; });
  snapshot.complete = true;
  const attempt = { context: 'guest:2026-11-10', game: 'backword' as const, started: Date.parse('2026-11-10T12:00:00Z'), wasFinished: false };
  expect(shouldCelebrate(snapshot, attempt.context, attempt)).toBe(true);
  expect(shouldCelebrate(snapshot, 'other:2026-11-10', attempt)).toBe(false);
  expect(shouldCelebrate(snapshot, attempt.context, { ...attempt, wasFinished: true })).toBe(false);
  expect(shouldCelebrate(snapshot, attempt.context, { ...attempt, started: attempt.started + 2000 })).toBe(false);
  expect(shouldCelebrate(snapshot, attempt.context, null)).toBe(false);
});
