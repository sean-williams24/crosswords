import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import fixtures from "../../../../docs/fixtures/anagram-v1.json";
import type { PuzzleShareResult } from "../share/puzzleResult";
import { AnagramBoard, AnagramDialog } from "./components";
import { mapAnagramRow } from "./repository";
import { placeTile, revealHint, startProgress } from "./engine";

const puzzle = mapAnagramRow(fixtures.puzzles[0]);
const now = new Date("2026-10-01T10:00:00Z");

describe("Anagram accessible controls", () => {
  it("places Hint in the top row and gives Shuffle the full row below", () => {
    const onHint = vi.fn();
    const onShuffle = vi.fn();
    const { container } = render(<AnagramBoard now={now} onHint={onHint} onPlace={vi.fn()} onRestart={vi.fn()} onShuffle={onShuffle} onUndo={vi.fn()} progress={startProgress(puzzle, now)} puzzle={puzzle} />);
    expect(Array.from(container.querySelectorAll(".anagram-controls button"), button => button.textContent)).toEqual(["Undo", "Restart", "Hint"]);
    expect(Array.from(container.querySelectorAll(".anagram-secondary-controls button"), button => button.textContent)).toEqual(["Shuffle"]);
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    fireEvent.click(screen.getByRole("button", { name: "Shuffle" }));
    expect(onHint).toHaveBeenCalledOnce();
    expect(onShuffle).toHaveBeenCalledOnce();
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.anagram-controls,\s*\.anagram-secondary-controls\s*\{[^}]*width:\s*min\(66\.667%, 510px\)/);
    expect(styles).toMatch(/\.anagram-secondary-controls\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  });

  it.each(["instructions", "hint", "giveUp", "stats", "result"] as const)("dismisses the %s sheet only on backdrop clicks", (kind) => {
    const onClose = vi.fn();
    const onConfirmGiveUp = vi.fn();
    const onConfirmHint = vi.fn();
    render(<MemoryRouter><AnagramDialog history={[]} kind={kind} now={now}
      onClose={onClose} onConfirmGiveUp={onConfirmGiveUp} onConfirmHint={onConfirmHint}
      progress={startProgress(puzzle, now)} puzzle={puzzle} shareResult={null}
      stats={{ averageSeconds: null, bestStreak: 0, played: 0, rollingScore: 0, solved: 0, streak: 0 }} /></MemoryRouter>);
    const dialog = screen.getByRole("dialog");
    fireEvent.click(dialog);
    fireEvent.click(screen.getAllByRole("heading")[0]);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirmGiveUp).not.toHaveBeenCalled();
    expect(onConfirmHint).not.toHaveBeenCalled();
  });

  it("lets the shared share menu keep its standard action styling", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toContain(".anagram-dialog > button:not(.anagram-dialog-close)");
    expect(styles).not.toMatch(/\.anagram-dialog button:not\(\.anagram-dialog-close\)\s*\{/);
    expect(styles).toMatch(/\.anagram-gameplay-dock > \.puzzle-result-share--compact\s*\{[^}]*position:\s*relative;[^}]*bottom:\s*auto;/);
  });

  it("exposes duplicate tile identities and disables unavailable actions", () => {
    const progress = startProgress(puzzle, now);
    const onPlace = vi.fn();
    render(<AnagramBoard now={now} onHint={vi.fn()} onPlace={onPlace} onRestart={vi.fn()} onShuffle={vi.fn()} onUndo={vi.fn()} progress={progress} puzzle={puzzle} />);
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Restart" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Letter R, tray position 1" }));
    expect(onPlace).toHaveBeenCalledWith(0);
  });

  it("keeps a revealed letter labelled and blocks a second hint", () => {
    const progress = revealHint(placeTile(startProgress(puzzle, now), puzzle, 0, now), puzzle, now);
    render(<AnagramBoard now={now} onHint={vi.fn()} onPlace={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onUndo={vi.fn()} progress={progress} puzzle={puzzle} />);
    expect(screen.getByLabelText("Cell 1: T, locked hint")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hint" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Letter R, tray position 1" })).toBeEnabled();
  });

  it("matches the iOS active-game information hierarchy", () => {
    const progress = startProgress(puzzle, now);
    const { container } = render(<AnagramBoard now={now} onHint={vi.fn()} onPlace={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onUndo={vi.fn()} progress={progress} puzzle={puzzle} />);

    expect(screen.getByText("YOUR ANSWER")).toBeInTheDocument();
    expect(screen.queryByText("TAP LETTERS IN ORDER")).not.toBeInTheDocument();
    expect(screen.queryByText("POINTS")).not.toBeInTheDocument();
    expect(container.querySelector(".anagram-gameplay-dock .anagram-tray")).not.toBeNull();
    expect(screen.getByLabelText("Scrambled letter tray").children).toHaveLength(1);
    expect(screen.getByLabelText("Scrambled letter tray").querySelectorAll("button")).toHaveLength(puzzle.answer.length);
    expect(screen.getByLabelText("Answer cells")).toHaveClass(`anagram-answer--${puzzle.answer.length}`);
    expect(screen.getByLabelText("Answer cells").children).toHaveLength(puzzle.answer.length);
  });

  it("uses the fixed 70-point Anagram rating scale", () => {
    const { container } = render(<AnagramDialog history={[]} kind="stats" now={now}
      onClose={vi.fn()} onConfirmGiveUp={vi.fn()} onConfirmHint={vi.fn()}
      progress={null} puzzle={null} shareResult={null}
      stats={{ averageSeconds: null, bestStreak: 0, played: 0, rollingScore: 0, solved: 0, streak: 0 }} />);

    expect(screen.getByLabelText("0 of 70 Anagram points")).toBeInTheDocument();
    expect(screen.getByText("0/70")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Anagram Stats" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "LAST 14 DAYS" })).toBeInTheDocument();
    expect(screen.getByLabelText("Anagram statistics summary")).toBeInTheDocument();
    expect(container.querySelectorAll(".anagram-stats__primary > span")).toHaveLength(3);
    expect(container.querySelectorAll(".anagram-history__row")).toHaveLength(15);
    expect(screen.getByText("TODAY")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Anagram stats" })).toHaveClass("anagram-dialog--stats");
    expect(screen.getByRole("dialog", { name: "Anagram stats" }).parentElement).toHaveClass("anagram-dialog-backdrop--stats");
  });

  it("centers the hint and give-up confirmations in the viewport", () => {
    const props = {
      history: [], now, onClose: vi.fn(), onConfirmGiveUp: vi.fn(), onConfirmHint: vi.fn(),
      progress: startProgress(puzzle, now), puzzle, shareResult: null,
      stats: { averageSeconds: null, bestStreak: 0, played: 0, rollingScore: 0, solved: 0, streak: 0 }
    };
    const { rerender } = render(<AnagramDialog {...props} kind="giveUp" />);

    expect(screen.getByRole("dialog", { name: "Give up?" }).parentElement).toHaveClass("game-confirmation-backdrop");

    rerender(<AnagramDialog {...props} kind="hint" />);

    const hint = screen.getByRole("dialog", { name: "Reveal a letter" });
    expect(hint).toHaveClass("game-confirmation-dialog--anagram");
    expect(hint.parentElement).toHaveClass("game-confirmation-backdrop");
    expect(screen.getByText(/locked letter may rule out some other answers/)).toBeInTheDocument();
  });

  it("matches the iOS How to Play information hierarchy", () => {
    const onClose = vi.fn();
    render(<AnagramDialog history={[]} kind="instructions" now={now}
      onClose={onClose} onConfirmGiveUp={vi.fn()} onConfirmHint={vi.fn()}
      progress={startProgress(puzzle, now)} puzzle={puzzle} shareResult={null}
      stats={{ averageSeconds: null, bestStreak: 0, played: 0, rollingScore: 0, solved: 0, streak: 0 }} />);

    const dialog = screen.getByRole("dialog", { name: "How to Play" });
    expect(dialog).toHaveClass("anagram-dialog--instructions");
    expect(dialog.parentElement).toHaveClass("anagram-dialog-backdrop--stats");
    expect(screen.getByRole("button", { name: "Close How to Play" })).toBeInTheDocument();
    for (const heading of ["Gameplay", "Timer", "Hint", "Scoring"]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    expect(screen.getByText("Under 30 seconds")).toBeInTheDocument();
    expect(screen.getByText("5 pts")).toBeInTheDocument();
    expect(screen.getByText("Give up", { selector: "dt" })).toBeInTheDocument();
    expect(screen.getByText("0 pts")).toBeInTheDocument();
    expect(screen.getByText(/rolling 14-day rating and streak/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close How to Play" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("presents the finished game in the iOS completion format with a staggered answer", () => {
    const usedTiles = new Set<number>();
    const placedTileIDs = Array.from(puzzle.answer).map((letter) => {
      const tile = Array.from(puzzle.initialScramble).findIndex((candidate, index) => candidate === letter && !usedTiles.has(index));
      usedTiles.add(tile);
      return tile;
    });
    const completed = {
      ...startProgress(puzzle, now),
      placedTileIDs,
      placementHistory: placedTileIDs,
      outcome: "solved" as const,
      completedAt: now.toISOString(),
      elapsedSecondsAtCompletion: 6,
      releaseDateScore: 5
    };
    const shareResult: PuzzleShareResult = {
      game: "anagram", gameName: "Anagram", issueNumber: puzzle.puzzleNumber, date: puzzle.date,
      outcome: "SOLVED", score: 5, streak: 1, totalGamesSolved: 1, ratingTier: "Starter",
      ratingPoints: 5, ratingMaxPoints: 70, primaryStat: { label: "SOLVE TIME", value: "0:06" },
      timeStat: { label: "PENALTY", value: "+0s" }, url: "https://example.com/anagram", caption: "Solved"
    };
    const onClose = vi.fn();

    const { container } = render(<MemoryRouter><AnagramDialog history={[completed]} kind="result" now={now}
      onClose={onClose} onConfirmGiveUp={vi.fn()} onConfirmHint={vi.fn()}
      progress={completed} puzzle={puzzle} shareResult={shareResult}
      stats={{ averageSeconds: 6, bestStreak: 1, played: 1, rollingScore: 5, solved: 1, streak: 1 }} /></MemoryRouter>);

    expect(screen.getByRole("dialog", { name: "Solved!" })).toHaveClass("anagram-dialog--completion");
    expect(screen.getByRole("heading", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByText(`PUZZLE #${puzzle.puzzleNumber}`)).toBeInTheDocument();
    expect(screen.getByText(/^\d{2}:\d{2}:\d{2}$/)).toBeInTheDocument();
    const share = screen.getByRole("button", { name: "Share result" });
    expect(share).toHaveClass("puzzle-result-share__button");
    expect(share.compareDocumentPosition(screen.getByText("NEXT ANAGRAM IN")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const completionStats = screen.getByLabelText("Anagram completion statistics");
    expect(completionStats).toHaveTextContent("0:06");
    expect(completionStats).toHaveTextContent("+0:00");
    expect(completionStats).toHaveTextContent("5/5");
    const answer = screen.getByLabelText(puzzle.answer);
    expect(answer.children).toHaveLength(puzzle.answer.length);
    expect(answer.children[0]).toHaveStyle({ animationDelay: "340ms" });
    expect(answer.children[puzzle.answer.length - 1]).toHaveStyle({ animationDelay: `${340 + (puzzle.answer.length - 1) * 120}ms` });
    expect(container.querySelector(".anagram-history")).not.toBeNull();
    expect(screen.getByRole("button", { name: "HOME" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "BACK TO GAME" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
