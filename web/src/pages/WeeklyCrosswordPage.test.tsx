import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { localWeekStartString } from "../features/backword/date";
import { emptyProgress } from "../features/crossword/engine";
import { createCrosswordStorage } from "../features/crossword/storage";
import { crosswordCloudRecord } from "../features/sync/progressSync";
import { WeeklyCrosswordPage } from "./WeeklyCrosswordPage";

const fetchProgress = vi.hoisted(() => vi.fn());
vi.mock("../features/sync/progressSync", async () => ({
  ...await vi.importActual<typeof import("../features/sync/progressSync")>("../features/sync/progressSync"),
  fetchGameProgress: fetchProgress
}));

vi.mock("../features/auth/AuthProvider", () => ({
  useAuth: () => ({
    ready: true,
    entitlementReady: true,
    entitlement: { isPro: true, expiresAt: null },
    user: { id: "pro-player" }
  })
}));

vi.mock("../features/crossword/repository", async () => {
  const actual = await vi.importActual<typeof import("../features/crossword/repository")>("../features/crossword/repository");
  const cells: import("../features/crossword/types").CrosswordPuzzle["cells"] = Array.from({ length: 13 }, () => Array.from({ length: 13 }, () => ({ letter: null, clueNumber: null, acrossClueId: null, downClueId: null })));
  cells[0][0] = { letter: "A", clueNumber: 1, acrossClueId: 0, downClueId: null };
  cells[0][1] = { letter: "B", clueNumber: null, acrossClueId: 0, downClueId: null };
  return {
    ...actual,
    createCrosswordRepository: () => ({
      getCurrentWeekly: async (date: string) => ({
        id: "weekly-crossword",
        puzzleNumber: 7,
        date,
        size: 13,
        cells,
        clues: [{ id: 0, direction: "across", number: 1, text: "Test clue", hint: "Test hint", answer: "AB", startRow: 0, startCol: 0, length: 2 }]
      })
    })
  };
});

describe("WeeklyCrosswordPage", () => {
  beforeEach(() => {
    localStorage.clear();
    fetchProgress.mockReset().mockResolvedValue(null);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("uses the Debug fill on the Pro Crossword and persists the unfinished board", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);
    await screen.findByRole("grid", { name: "Crossword grid" });
    await user.keyboard("A");
    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    await user.click(screen.getByRole("button", { name: "Debug" }));
    await user.click(within(screen.getByRole("dialog", { name: "Debug" })).getByRole("button", { name: "Fill All But One Answer" }));

    const storage = createCrosswordStorage(undefined, { kind: "weekly", userId: "pro-player" });
    const saved = storage.loadSavedProgress("weekly-crossword");
    expect(saved).toMatchObject({ completedAt: null, completedClueIds: [], isWeekly: true });
    expect(saved?.entries[0][0]).toBeNull();
    expect(screen.getByRole("gridcell", { name: /Row 1, column 1/ })).toHaveClass("is-selected");
    await user.keyboard("AB");
    expect(storage.loadSavedProgress("weekly-crossword")?.completedAt).toBeTruthy();
  });

  it("selects a clue from the sidebar while the grid stays playable", async () => {
    vi.stubGlobal("innerWidth", 1536);
    const user = userEvent.setup();
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);
    const sidebar = await screen.findByRole("complementary", { name: "Crossword clues" });
    const actions = screen.getByRole("navigation", { name: "Crossword actions" });
    expect(within(actions).queryByRole("button", { name: "Clues" })).not.toBeInTheDocument();
    const row = within(sidebar).getByRole("button", { name: /Test clue/ });
    expect(within(sidebar).getByRole("heading", { name: "ACROSS" })).toBeVisible();
    expect(within(sidebar).getByRole("heading", { name: "DOWN" })).toBeVisible();
    const first = screen.getByRole("gridcell", { name: /Row 1, column 1/ });
    await user.click(screen.getByRole("gridcell", { name: /Row 1, column 2/ }));
    expect(first).not.toHaveClass("is-selected");
    await user.click(row);
    expect(first).toHaveClass("is-selected");
    expect(row).toHaveAttribute("aria-current", "true");
    await user.keyboard("A");
    expect(first).toHaveTextContent("A");
  });

  it("opens clues from the navigation on a narrow viewport", async () => {
    vi.stubGlobal("innerWidth", 390);
    const user = userEvent.setup();
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);
    const actions = screen.getByRole("navigation", { name: "Crossword actions" });
    await user.click(await within(actions).findByRole("button", { name: "Clues" }));
    expect(screen.queryByRole("complementary", { name: "Crossword clues" })).toBeNull();
    const dialog = screen.getByRole("dialog", { name: "Clues" });
    await user.click(within(dialog).getByRole("button", { name: /Test clue/ }));
    expect(screen.queryByRole("dialog", { name: "Clues" })).toBeNull();
    expect(screen.getByRole("gridcell", { name: /Row 1, column 1/ })).toHaveClass("is-selected");
  });

  it("opens the weekly grid while fetching only its progress and restores that save", async () => {
    const date = localWeekStartString();
    const saved = emptyProgress({ id: "weekly-crossword", date, size: 13 });
    saved.entries[0][0] = "A";
    let deliver!: (record: ReturnType<typeof crosswordCloudRecord>) => void;
    fetchProgress.mockReturnValue(new Promise((resolve) => { deliver = resolve; }));
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);

    expect(await screen.findByRole("grid", { name: "Crossword grid" })).toBeInTheDocument();
    const controls = screen.getByRole("group", { name: "Crossword keyboard" }).closest(".cw-game-controls");
    expect(controls?.closest(".bw-shell")?.nextElementSibling).toBe(screen.getByRole("navigation", { name: "Footer" }).closest("footer"));
    expect(fetchProgress).toHaveBeenCalledExactlyOnceWith("pro-player", "weekly_crossword", "weekly-crossword", expect.any(AbortSignal));
    await act(async () => deliver(crosswordCloudRecord(saved, "weekly")));
    expect(screen.getByRole("gridcell", { name: /Row 1, column 1/ })).toHaveTextContent("A");
  });

  it("offers a navigation flag, confirms give-up, and restores a revealed Pro game without a solved score", async () => {
    const user = userEvent.setup();
    const page = render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);
    const button = await screen.findByRole("button", { name: "Give up" });
    expect(screen.getByRole("navigation", { name: "Crossword actions" })).toContainElement(button);
    await user.keyboard("A");
    const storage = createCrosswordStorage(undefined, { kind: "weekly", userId: "pro-player" });
    const before = storage.loadProgressForDate(localWeekStartString());
    await user.click(button);
    const paused = storage.loadProgressForDate(localWeekStartString());
    expect(paused?.entries).toEqual(before?.entries);
    expect(paused?.activePlayMilliseconds).toBeGreaterThanOrEqual(before?.activePlayMilliseconds ?? 0);
    await user.keyboard("B{Backspace}");
    expect(storage.loadProgressForDate(localWeekStartString())).toEqual(paused);
    await user.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(storage.loadProgressForDate(localWeekStartString())).toEqual(paused);
    await user.click(button);
    await user.click(screen.getByRole("button", { name: "Give up and reveal" }));
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toHaveTextContent("0/5");
    expect(screen.getByText("This week: 0/5")).toBeInTheDocument();
    expect(storage.loadProgressForDate(localWeekStartString())).toMatchObject({ releaseDateScore: 0, gaveUpScore: 0 });
    expect(screen.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Crossword keyboard" })).getByRole("button", { name: "A" })).toBeDisabled();
    page.unmount();
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toBeInTheDocument();
  });

  it("loads the Pro 13×13 grid, opens the same instructions modal, offers hints, and uses weekly completion copy", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);

    const masthead = screen.getByRole("banner");
    expect(masthead.nextElementSibling).toBe(screen.getByRole("heading", { name: "PRO CROSSWORD" }));
    expect(masthead.nextElementSibling).toHaveClass("game-title-spacing");
    expect(within(masthead).getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
    expect(within(masthead).getByRole("navigation", { name: "Crossword actions" })).toBeInTheDocument();
    const grid = await screen.findByRole("grid", { name: "Crossword grid" });
    expect(grid).toHaveClass("cw-grid--weekly");
    expect(grid.parentElement).toHaveClass("cw-grid-frame");
    expect(screen.getByText("#7")).toHaveClass("cw-puzzle-issue");
    await user.click(screen.getByRole("button", { name: "Rules" }));
    expect(screen.getByRole("dialog", { name: "How to Play" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));
    await user.click(screen.getByRole("button", { name: "Show hint" }));
    expect(screen.getByRole("dialog", { name: "Use a hint?" })).toHaveTextContent("This hint and the next one are free. The third costs 1 point.");
    expect(screen.queryByText("Test hint")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Show hint" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("This hint and the next one are free. The third costs 1 point.");
    const hintButton = screen.getByRole("button", { name: "Show hint" });
    expect(hintButton).toHaveAttribute("data-revealed", "false");
    const bulb = hintButton.querySelector("svg")?.outerHTML;
    expect(bulb).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Reveal clue" }));
    const revealed = screen.getByRole("button", { name: "Show clue" });
    expect(revealed).toHaveAttribute("data-revealed", "true");
    expect(revealed.querySelector("svg")?.outerHTML).toBe(bulb);
    await user.click(revealed);
    expect(screen.getByRole("button", { name: "Show hint" })).toHaveAttribute("data-revealed", "true");
    await user.click(screen.getByRole("button", { name: "Show hint" }));
    expect(screen.getByText("Test hint")).toBeInTheDocument();
    await user.keyboard("AB");

    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByText("NEXT WEEKLY CROSSWORD IN")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "BACK TO GAME" }));
    const gameShareButton = screen.getByRole("button", { name: "Share result" });
    expect(gameShareButton).toHaveClass("puzzle-result-share__button--compact");
    expect(gameShareButton.closest(".puzzle-result-share--compact")?.parentElement).toHaveClass("cw-game-main");
  });

  it("reopens a completed game with results and sharing available", async () => {
    const date = localWeekStartString();
    const progress = emptyProgress({ id: "weekly-crossword", date, size: 13 });
    progress.entries[0][0] = "A";
    progress.entries[0][1] = "B";
    progress.completedClueIds = [0];
    progress.completedAt = new Date().toISOString();
    progress.releaseDateScore = 5;
    createCrosswordStorage(undefined, { kind: "weekly", userId: "pro-player" }).saveProgress(progress);

    render(<MemoryRouter><WeeklyCrosswordPage /></MemoryRouter>);

    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share result" })).toBeInTheDocument();
  });
});
