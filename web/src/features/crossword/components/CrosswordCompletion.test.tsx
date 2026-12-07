import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { localDateOffset, localDateString, localWeekStartString } from "../../backword/date";
import type { PlayerProfileRating } from "../../profile/profileRating";
import { deriveCrosswordStats, deriveWeeklyCrosswordStats, emptyProgress } from "../engine";
import { CrosswordCompletion } from "./CrosswordCompletion";
import { CrosswordStats } from "./CrosswordStats";

vi.mock("../../share/PuzzleResultShare", () => ({
  PuzzleResultShare: () => <button type="button">Share result</button>
}));

const today = localDateString();
const yesterday = localDateOffset(today, -1);
const puzzle = { id: "today", puzzleNumber: 14, date: today, size: 9, clues: [], cells: [] };
const rating: PlayerProfileRating = { days: [], maxPoints: 140, totalPoints: 0, fraction: 0, tier: "Novice" };

describe("crossword completion", () => {
  it.each(["Solved!", "Finished", "Gave up"])("shows the Stats history below the metrics for %s", title => {
    const completedAt = new Date(`${title === "Finished" ? localDateOffset(today, 1) : today}T12:00:00`).toISOString();
    const progress = {
      ...emptyProgress(puzzle),
      completedAt,
      activePlayMilliseconds: 17_000,
      gaveUpAt: title === "Gave up" ? completedAt : null,
      hintsUsed: 1,
      releaseDateScore: title === "Solved!" ? 5 : 2
    };
    const previous = {
      ...emptyProgress({ ...puzzle, id: "yesterday", date: yesterday }),
      completedAt: new Date(`${yesterday}T12:00:00`).toISOString(),
      activePlayMilliseconds: 25_000,
      releaseDateScore: 4
    };
    const stats = deriveCrosswordStats([progress, previous]);
    const { rerender } = render(<MemoryRouter>
      <CrosswordCompletion onClose={vi.fn()} progress={progress} puzzle={puzzle} rating={rating} stats={stats} />
    </MemoryRouter>);

    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    const share = screen.getByRole("button", { name: "Share result" });
    expect(share.compareDocumentPosition(screen.getByText("NEXT QUICK CROSSWORD IN")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const metrics = screen.getByRole("region", { name: "Crossword completion statistics" });
    expect(metrics).toHaveTextContent("1HINTS");
    expect(metrics).toHaveTextContent(`${title === "Finished" ? 0 : progress.releaseDateScore}/5SCORE`);
    const history = screen.getByRole("table", { name: "LAST 14 DAYS" });
    expect(metrics.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const rows = within(history).getAllByRole("row");
    expect(rows).toHaveLength(15);
    expect(rows.slice(1).map(row => row.querySelector("time")?.dateTime))
      .toEqual(Array.from({ length: 14 }, (_, offset) => localDateOffset(today, -offset)));
    expect(rows[1]).toHaveTextContent("TODAY");
    expect(within(rows[2]).getAllByRole("cell").slice(1).map(cell => cell.textContent?.trim())).toEqual(["4", "00:00:25"]);
    expect(within(rows[3]).getAllByRole("cell").slice(1).map(cell => cell.textContent?.trim())).toEqual(["0", "–"]);

    const completedRows = rows.map(row => row.textContent);
    rerender(<MemoryRouter><CrosswordStats onClose={vi.fn()} stats={stats} /></MemoryRouter>);
    expect(within(screen.getByRole("table", { name: "LAST 14 DAYS" })).getAllByRole("row").map(row => row.textContent))
      .toEqual(completedRows);
  });

  it("keeps the weekly history on the Pro Crossword stats sheet", () => {
    const weeklyPuzzle = { ...puzzle, date: localWeekStartString(), size: 13 };
    const progress = { ...emptyProgress(weeklyPuzzle), completedAt: new Date().toISOString() };
    const stats = deriveWeeklyCrosswordStats([progress]);
    const { rerender } = render(<MemoryRouter>
      <CrosswordCompletion kind="weekly" onClose={vi.fn()} progress={progress} puzzle={weeklyPuzzle} rating={rating} stats={stats} />
    </MemoryRouter>);

    expect(screen.getByRole("button", { name: "Share result" }).compareDocumentPosition(screen.getByText("NEXT WEEKLY CROSSWORD IN")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    rerender(<MemoryRouter><CrosswordStats kind="weekly" onClose={vi.fn()} stats={stats} /></MemoryRouter>);
    expect(screen.getByRole("table", { name: "LAST 14 DAYS" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "PREVIOUS GAMES" })).toBeInTheDocument();
  });
});
