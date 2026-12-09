import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DailyChallengeCelebration, DailyChallengeSummary } from './DailyChallengeViews';
import { DailyIntervlsLineup } from './DailyIntervlsLineup';
import { dailyChallenge } from './dailyChallenge';

const snapshot = dailyChallenge('2026-11-10', { backword: null, crossword: null, puzzle: null, anagram: null, midword: null });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('labels all five markers in the correct order', () => {
  render(<DailyChallengeSummary snapshot={snapshot} celebration={0} />);
  expect(screen.getAllByRole('img').map(e => e.getAttribute('aria-label'))).toEqual(['Decifr: Not started', 'Backword: Not started', 'Quick Crossword: Not started', 'Anagram: Not started', 'Midword: Not started']);
});
it('uses the Quick Crossword card gradient for its daily marker and themed reds for its labels', () => {
  render(<DailyChallengeSummary snapshot={snapshot} celebration={0} />);
  const marker = screen.getByRole('img', { name: 'Quick Crossword: Not started' });
  expect(marker).toHaveClass('daily-marker', 'daily-crossword');
  const css = readFileSync('src/features/home/dailyChallenge.css', 'utf8');
  expect(css).toMatch(/\.daily-crossword \{[^}]*--daily-color: #ff4b3d;[^}]*--daily-marker-fill: var\(--quick-crossword-gradient\)/);
  expect(css).toMatch(/html\[data-theme="light"\] \.daily-crossword \{[^}]*--daily-color: #a1342d/);
  expect(css).toMatch(/\.daily-marker > span \{[^}]*background: var\(--daily-marker-fill, var\(--daily-color\)\)/);
});
it('clips the card gradient to Quick Crossword lettering in the guide, profile and celebration', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<>
    <DailyIntervlsLineup />
    <DailyIntervlsLineup snapshot={snapshot} />
    <DailyChallengeCelebration snapshot={snapshot} dismiss={() => {}} openArchive={() => {}} />
  </>);
  const selector = '.daily-celebration__row.daily-crossword > strong';
  const titles = screen.getAllByText('QUICK CROSSWORD');
  expect(titles).toHaveLength(3);
  for (const title of titles) expect(title.matches(selector)).toBe(true);
  const css = readFileSync('src/features/home/dailyChallenge.css', 'utf8');
  const rule = css.split(selector + ' {')[1].split('}')[0];
  expect(rule).toContain('var(--quick-crossword-gradient)');
  expect(rule).toContain('background-clip: text');
  expect(rule).toContain('color: transparent');
});
it('reveals each result and total in sequence and closes on escape', () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const dismiss = vi.fn();
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={dismiss} openArchive={() => {}} />);
  expect(screen.getByRole('heading')).toHaveFocus();
  expect(screen.queryByText('DAILY TOTAL')).not.toBeInTheDocument();
  act(() => vi.advanceTimersByTime(300));
  expect(screen.getByText('DECIFR').closest('.daily-celebration__row')).toHaveClass('is-visible');
  expect(screen.getByAltText('Backword').closest('.daily-celebration__row')).not.toHaveClass('is-visible');
  for (let i = 0; i < 10; i++) act(() => vi.advanceTimersByTime(i % 2 === 0 ? 300 : 450));
  expect(screen.getByText('DAILY TOTAL')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(dismiss).toHaveBeenCalledOnce();
});
it('shows the complete result immediately with reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={() => {}} openArchive={() => {}} />);
  expect(screen.getByText('DAILY TOTAL')).toBeVisible();
  expect(screen.getAllByText('/ 5')).toHaveLength(5);
});

it('uses the iOS Midword artwork with the same dark-mode colour split', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={() => {}} openArchive={() => {}} />);
  expect(screen.getByRole('img', { name: 'Midword' })).toHaveAttribute('src', '/brand/midword-logo.png');
  expect(readFileSync('public/brand/midword-logo.png')).toEqual(readFileSync('../Backword/Resources/Assets.xcassets/MidwordLogo.imageset/Untitled - 05 October 2026 at 23.33.36 (2)@3x.png'));
  const css = readFileSync('src/features/home/dailyChallenge.css', 'utf8');
  expect(css).toMatch(/html\[data-theme="dark"\] \.daily-celebration__midword-logo::after[\s\S]*?linear-gradient\(var\(--midword-accent\) 49%, var\(--midword-text\) 49%\)/);
});
it('dismisses when clicking outside the celebration but not inside it', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const dismiss = vi.fn();
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={dismiss} openArchive={() => {}} />);
  const dialog = screen.getByRole('dialog');
  fireEvent.click(screen.getByRole('heading'));
  fireEvent.click(dialog);
  expect(dismiss).not.toHaveBeenCalled();
  fireEvent.click(dialog.parentElement!);
  expect(dismiss).toHaveBeenCalledOnce();
});

it('draws the completion border on the card so it follows its shape and hover movement', () => {
  const css = readFileSync('src/features/home/dailyChallenge.css', 'utf8');
  const cardStyles = readFileSync('src/styles.css', 'utf8');
  expect(css).toMatch(/\.home-dashboard__game\.is-daily-finished \.home-game-card::after\s*\{[^}]*border-color:\s*var\(--daily-color\)/);
  expect(css).not.toMatch(/\.home-dashboard__game\.is-daily-finished::after/);
  expect(css).toMatch(/\.home-game-card:focus-visible::after\s*\{[^}]*border-color:\s*var\(--app-text-primary\)/);
  expect(cardStyles).toMatch(/\.home-game-card::after\s*\{[^}]*inset:\s*0[^}]*border-radius:\s*inherit/);
});

it('offers distinct archive and Home actions', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const dismiss = vi.fn();
  const openArchive = vi.fn();
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={dismiss} openArchive={openArchive} />);
  expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Explore the archive' }));
  expect(openArchive).toHaveBeenCalledOnce();
  expect(dismiss).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Back to home' }));
  expect(dismiss).toHaveBeenCalledOnce();
});

it('cycles keyboard focus through both actions in each direction', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  render(<DailyChallengeCelebration snapshot={snapshot} dismiss={() => {}} openArchive={() => {}} />);
  const archive = screen.getByRole('button', { name: 'Explore the archive' });
  const home = screen.getByRole('button', { name: 'Back to home' });
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(archive).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(home).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(archive).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
  expect(home).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
  expect(archive).toHaveFocus();
});
