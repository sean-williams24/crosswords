import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localDateString } from "../features/backword/date";
import { giveUp, placeTile, reviewAnagramPuzzle, startProgress, type AnagramPuzzle } from "../features/anagram/engine";
import { createAnagramStorage } from "../features/anagram/storage";
import { AnagramBoard } from "../features/anagram/components";
import { AnagramPage } from "./AnagramPage";

const repositoryState = vi.hoisted(() => ({ offline: false, fetch: vi.fn(), firstRelease: vi.fn(),
  auth: { ready: true, entitlementReady: true, entitlement: null, user: null }
}));

vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => repositoryState.auth }));

vi.mock("../features/anagram/repository", () => ({
  createAnagramRepository: () => ({
    getFirstReleaseDate: repositoryState.firstRelease,
    getByDate: async (date: string) => {
      if (repositoryState.offline) throw new Error("Offline");
      return repositoryState.fetch(date);
    }
  })
}));

describe("Anagram browser game", () => {
  it("keeps the stopwatch and elapsed time together above the hint penalty", () => {
    const puzzle = reviewAnagramPuzzle(localDateString());
    const now = new Date();
    const progress = { ...startProgress(puzzle, now), activePlayMilliseconds: 2000, penaltySeconds: 30 };
    render(<AnagramBoard puzzle={puzzle} progress={progress} now={now}
      onPlace={vi.fn()} onUndo={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onHint={vi.fn()} />);

    const timer = screen.getByRole("timer", { name: "Elapsed time" });
    expect(timer).toHaveClass("game-timer");
    expect(timer).toHaveTextContent("0:02");
    expect(timer.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(timer.nextElementSibling).toBe(screen.getByText("+0:30 hint penalty"));
  });

  it.each([
    [null, "YOUR ANSWER"],
    ["solved", "You got it, the answer was..."],
    ["gave_up", "You gave up, the answer was..."]
  ] as const)("shows the answer label for outcome %s", (outcome, label) => {
    const puzzle = reviewAnagramPuzzle(localDateString());
    const progress = { ...startProgress(puzzle), outcome };
    render(<AnagramBoard puzzle={puzzle} progress={progress} now={new Date()}
      onPlace={vi.fn()} onUndo={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onHint={vi.fn()} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByLabelText("Answer cells").classList.contains("is-gave-up")).toBe(outcome === "gave_up");
  });
  it("reveals the answer and clears the tray after giving up", () => {
    const puzzle = reviewAnagramPuzzle(localDateString());
    const partial = placeTile(startProgress(puzzle), puzzle, 0);
    const progress = giveUp(partial);
    render(<AnagramBoard puzzle={puzzle} progress={progress} now={new Date()}
      onPlace={vi.fn()} onUndo={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onHint={vi.fn()} />);
    expect(screen.getByLabelText("Answer cells")).toHaveTextContent(puzzle.answer);
    expect(screen.getByLabelText("Answer cells")).toHaveClass("is-gave-up");
    expect(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8")).toMatch(/\.anagram-answer\.is-gave-up \.anagram-cell\.is-filled\s*\{[^}]*background:\s*var\(--anagram-gave-up\)/);
    expect(within(screen.getByLabelText("Scrambled letter tray")).queryAllByRole("button")).toHaveLength(0);
    expect(progress.placedTileIDs).toEqual(partial.placedTileIDs);
  });
  it.each([
    { answer: "BUBBLES", initialScramble: "BBBLUES" },
    { answer: "TRIANGLE", initialScramble: "RAGTLINE" },
    { answer: "BLUEBERRY", initialScramble: "RYBBERUEL" }
  ])("keeps every $answer tile in one row", ({ answer, initialScramble }) => {
    const puzzle = { ...reviewAnagramPuzzle(localDateString()), answer, initialScramble, acceptedAnswers: [] };
    const progress = startProgress(puzzle);
    const onPlace = vi.fn();
    render(<AnagramBoard puzzle={puzzle} progress={progress} now={new Date()}
      onPlace={onPlace} onUndo={vi.fn()} onRestart={vi.fn()} onShuffle={vi.fn()} onHint={vi.fn()} />);
    const tray = screen.getByLabelText("Scrambled letter tray");
    expect(tray.querySelectorAll(".anagram-letter-row")).toHaveLength(1);
    expect(within(tray).getAllByRole("button")).toHaveLength(answer.length);
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).not.toMatch(/\.anagram-tray\s*\{[^}]*flex-direction:\s*column/);
    expect(styles).toMatch(/\.anagram-tile\s*\{[^}]*min-width:\s*0;[^}]*flex:\s*0 1 var\(--anagram-tray-letter-size\)/);
  });

  beforeEach(() => {
    localStorage.clear();
    repositoryState.offline = false;
    repositoryState.auth = { ready: true, entitlementReady: true, entitlement: null, user: null };
    repositoryState.fetch.mockReset().mockImplementation(async date => ({ ...reviewAnagramPuzzle(date), id: "today-anagram", puzzleNumber: 7 }));
    repositoryState.firstRelease.mockReset().mockResolvedValue(localDateString());
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  });

  it("keeps offering Anagram hints until the final reveal opens the solved result", async () => {
    const user = userEvent.setup();
    const puzzle = { ...reviewAnagramPuzzle(localDateString()), id: "today-anagram", puzzleNumber: 7 };
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    for (let count = 1; count <= puzzle.answer.length; count++) {
      await user.click(screen.getByRole("button", { name: "Hint" }));
      await user.click(screen.getByRole("button", { name: "Reveal letter (+30s)" }));
      expect(screen.getAllByLabelText(/locked hint/)).toHaveLength(count);
    }
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(createAnagramStorage().loadProgress(puzzle)).toMatchObject({
      outcome: "solved", penaltySeconds: puzzle.answer.length * 30
    });
  });

  it.each([
    { outcome: "solved", offline: false },
    { outcome: "gave_up", offline: false },
    { outcome: "solved", offline: true },
    { outcome: "gave_up", offline: true }
  ] as const)("reopens a saved $outcome result once per visit with offline=$offline", async ({ outcome, offline }) => {
    const user = userEvent.setup();
    const date = localDateString();
    const puzzle = { ...reviewAnagramPuzzle(date), id: "today-anagram", puzzleNumber: 7 };
    const finishedAt = new Date(`${date}T12:00:00`);
    let progress = startProgress(puzzle, new Date(finishedAt.getTime() - 20_000));
    if (outcome === "gave_up") {
      progress = giveUp(progress, finishedAt);
    } else {
      for (const letter of puzzle.answer) {
        const tile = Array.from(puzzle.initialScramble).findIndex((value, index) =>
          value === letter && !progress.placedTileIDs.includes(index));
        progress = placeTile(progress, puzzle, tile, finishedAt);
      }
    }
    const storage = createAnagramStorage();
    storage.cachePuzzle(puzzle);
    storage.saveProgress(progress);
    const saved = storage.loadProgress(puzzle);
    repositoryState.offline = offline;
    const game = <MemoryRouter><AnagramPage /></MemoryRouter>;
    const page = render(game);
    const title = outcome === "solved" ? "Solved!" : "Finished";

    const completion = await screen.findByRole("dialog", { name: title });
    expect(within(completion).getByRole("button", { name: "Share result" })).toBeInTheDocument();
    expect(within(completion).queryByRole("button", { name: /^Close/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    if (offline) expect(screen.getByText("Playing saved game offline")).toBeInTheDocument();

    await user.click(within(completion).getByRole("button", { name: "BACK TO GAME" }));
    page.rerender(game);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(storage.loadProgress(puzzle)).toEqual(saved);

    page.unmount();
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    expect(await screen.findByRole("dialog", { name: title })).toBeInTheDocument();
    expect(storage.loadProgress(puzzle)).toEqual(saved);
  });

  it("keeps the title and issue at the top while centering the introduction until Start is pressed", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    const start = await screen.findByRole("button", { name: "Start" });
    expect(screen.getByRole("heading", { name: "ANAGRAM", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Puzzle #7")).toBeInTheDocument();
    const title = screen.getByRole("heading", { name: "ANAGRAM", level: 1 }).parentElement!;
    const masthead = screen.getByRole("banner");
    expect(masthead.nextElementSibling).toBe(screen.getByRole("main"));
    expect(within(masthead).getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("main").firstElementChild).toBe(title);
    expect(title).toHaveClass("game-title-spacing");
    expect(title).toContainElement(screen.getByText("Puzzle #7"));
    expect(title.nextElementSibling).toContainElement(start);
    expect(start.closest(".timed-game-start-body")).toBeInTheDocument();
    expect(start.closest("main")).toHaveClass("timed-game-start-layout");
    expect(screen.getByRole("region", { name: "Anagram introduction" })).toContainElement(start);
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Anagram actions" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(createAnagramStorage().hasSeenTip()).toBe(false);
    await user.click(start);
    expect(screen.getByRole("main")).not.toHaveClass("timed-game-start-layout");
    const actions = within(within(masthead).getByRole("navigation", { name: "Anagram actions" }));
    expect(actions.getByRole("button", { name: "Give up" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Anagram stats" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Rules" })).toBeVisible();
    expect(actions.getByRole("tooltip")).toBeVisible();
  });

  it("hides the footer in the mobile layout while retaining it on the page", async () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/@media \(max-width: 700px\) \{\s*\.anagram-page > \.site-footer \{ display: none; \}/);

    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    expect(document.querySelector(".anagram-page > .site-footer")).toBeInTheDocument();
    await screen.findByRole("button", { name: "Start" });
  });

  it("renders the introduction immediately and keeps its layout while the puzzle loads", async () => {
    let resolvePuzzle!: (puzzle: AnagramPuzzle) => void;
    repositoryState.fetch.mockReturnValue(new Promise<AnagramPuzzle>(resolve => { resolvePuzzle = resolve; }));
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    const introduction = screen.getByRole("region", { name: "Anagram introduction" });
    const main = screen.getByRole("main");
    const title = main.firstElementChild!;
    const start = within(introduction).getByRole("button", { name: "Start" });
    expect(main).toHaveClass("timed-game-start-layout");
    expect(introduction).toHaveAttribute("aria-busy", "true");
    expect(start).toBeDisabled();
    expect(screen.queryByText(/Loading Anagram|Checking Anagram access|Daily puzzle/)).not.toBeInTheDocument();
    await userEvent.setup().click(start);
    expect(createAnagramStorage().loadAllProgress()).toEqual([]);
    await act(async () => resolvePuzzle({ ...reviewAnagramPuzzle(localDateString()), id: "today-anagram", puzzleNumber: 7 }));
    expect(screen.getByRole("main")).toBe(main);
    expect(main.firstElementChild).toBe(title);
    expect(screen.getByRole("region", { name: "Anagram introduction" })).toBe(introduction);
    expect(title).toContainElement(screen.getByText("Puzzle #7"));
    expect(start).toBeEnabled();
    expect(introduction).toHaveAttribute("aria-busy", "false");
  });

  it("keeps the current shell visible during access checks without fetching or starting a game", async () => {
    repositoryState.auth.ready = false;
    const page = render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "ANAGRAM", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Anagram introduction" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.queryByRole("navigation", { name: "Anagram actions" })).not.toBeInTheDocument();
    expect(repositoryState.fetch).not.toHaveBeenCalled();
    expect(screen.queryByText("Checking Anagram access…")).not.toBeInTheDocument();
    repositoryState.auth.ready = true;
    page.rerender(<MemoryRouter><AnagramPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Start" })).toBeEnabled());
  });

  it.each([false, true])("restores cached content on the first render with started=%s while revalidating", async started => {
    const puzzle = { ...reviewAnagramPuzzle(localDateString()), id: "today-anagram", puzzleNumber: 7 };
    const storage = createAnagramStorage();
    storage.cachePuzzle(puzzle);
    const progress = startProgress(puzzle);
    if (started) storage.saveProgress(progress);
    let resolvePuzzle!: (puzzle: AnagramPuzzle) => void;
    repositoryState.fetch.mockReturnValue(new Promise<AnagramPuzzle>(resolve => { resolvePuzzle = resolve; }));
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    expect(screen.getByText("Puzzle #7")).toBeInTheDocument();
    if (started) {
      expect(screen.getByRole("region", { name: "Anagram board" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Anagram introduction" })).not.toBeInTheDocument();
    } else {
      expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
      await userEvent.setup().click(screen.getByRole("button", { name: "Start" }));
    }
    const startedAt = storage.loadProgress(puzzle)?.startedAt;
    await act(async () => resolvePuzzle(puzzle));
    expect(screen.getByRole("region", { name: "Anagram board" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(storage.loadProgress(puzzle)?.startedAt).toBe(startedAt);
  });

  it("loads the puzzle without waiting for optional first-release metadata", async () => {
    repositoryState.firstRelease.mockReturnValue(new Promise(() => {}));
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    expect(await screen.findByText("Puzzle #7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
  });

  it("centres the game title and issue number in the same header", async () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const titleBlock = styles.match(/\.anagram-title-block\s*\{([^}]*)\}/)?.[1];
    expect(titleBlock).toMatch(/text-align:\s*center/);

    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    const title = screen.getByRole("heading", { name: "ANAGRAM", level: 1 });
    const header = title.closest(".anagram-title-block");
    expect(header).toContainElement(await screen.findByText("Puzzle #7"));
  });

  it("adds space below the guess cells and puts the site footer after the game on desktop", async () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const board = styles.match(/\.anagram-board\s*\{([^}]*)\}/)?.[1];
    const dock = styles.match(/\.anagram-gameplay-dock\s*\{([^}]*)\}/)?.[1];

    expect(board).toMatch(/display:\s*flex/);
    expect(board).toMatch(/flex-direction:\s*column/);
    expect(board).toMatch(/padding:\s*clamp\(24px, 3\.5vh, 40px\) 0 48px/);
    expect(styles).toMatch(/\.anagram-board\s*\{\s*padding-bottom:\s*80px;/);
    expect(dock).toMatch(/margin:\s*auto auto 0/);
    expect(styles).toMatch(/@media \(width > 700px\)\s*\{\s*\.anagram-shell\s*\{[^}]*min-height:\s*100dvh;[^}]*\}\s*\.anagram-board\s*\{\s*row-gap:\s*24px;/);

    const user = userEvent.setup();
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Start" }));
    const boardElement = screen.getByRole("region", { name: "Anagram board" });
    const shell = boardElement.closest(".anagram-shell");
    expect(shell?.nextElementSibling).toBe(screen.getByRole("navigation", { name: "Footer" }).closest("footer"));
    expect(boardElement.querySelector(".anagram-gameplay-dock")).toContainElement(screen.getByLabelText("Scrambled letter tray"));
    expect(screen.getByRole("navigation", { name: "Anagram actions" })).toContainElement(screen.getByRole("button", { name: "Give up" }));
  });

  it.each(["solved", "gave_up"])("places the compact share action above the tray after a %s completion closes", async (outcome) => {
    const user = userEvent.setup();
    render(<MemoryRouter><AnagramPage /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: "Start" }));
    expect(screen.queryByRole("button", { name: "Share result" })).not.toBeInTheDocument();

    if (outcome === "solved") {
      for (const letter of "TRIANGLE") {
        await user.click(screen.getByRole("button", { name: new RegExp(`^Letter ${letter}, tray position`) }));
      }
    } else {
      await user.click(screen.getByRole("button", { name: "Give up" }));
      await user.click(screen.getByRole("button", { name: "Give up and reveal" }));
    }
    const completion = await screen.findByRole("dialog", { name: outcome === "solved" ? "Solved!" : "Finished" });
    expect(within(completion).getByRole("button", { name: "Share result" })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).queryByRole("button", { name: "Share result" })).not.toBeInTheDocument();

    await user.click(within(completion).getByRole("button", { name: "BACK TO GAME" }));
    const actions = within(screen.getByRole("navigation", { name: "Anagram actions" }));
    expect(actions.getByRole("button", { name: "Anagram stats" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Rules" })).toBeVisible();
    expect(actions.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    const gameShareButton = within(screen.getByRole("main")).getByRole("button", { name: "Share result" });
    expect(gameShareButton).toHaveClass("puzzle-result-share__button--compact");
    const share = gameShareButton.closest(".puzzle-result-share--compact")!;
    expect(share.parentElement).toHaveClass("anagram-gameplay-dock");
    const tray = screen.getByLabelText("Scrambled letter tray");
    expect(share.nextElementSibling).toBe(tray);

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const mobileSharing = styles.match(/@media \(max-width: 699px\) \{\s*\.puzzle-result-share__fallback[^}]*\}\s*\.anagram-gameplay-dock > \.puzzle-result-share--compact\s*\{([^}]*)\}/)?.[1];
    expect(mobileSharing).toMatch(/position:\s*relative/);
    expect(mobileSharing).toMatch(/top:\s*auto/);
    expect(mobileSharing).toMatch(/margin:\s*0 0 16px auto/);
    expect(styles).not.toContain(".anagram-main > .puzzle-result-share--compact");
  });
});
