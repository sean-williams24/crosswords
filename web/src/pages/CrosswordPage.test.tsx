import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "postcss";
import { localDateString, localDateOffset } from "../features/backword/date";
import { emptyProgress } from "../features/crossword/engine";
import { createCrosswordStorage } from "../features/crossword/storage";
import { CrosswordPage } from "./CrosswordPage";

const repositoryDates = vi.hoisted(() => ({ values: [] as string[], hasCrossingClue: false }));

vi.mock("../features/crossword/repository", async () => {
  const actual = await vi.importActual<typeof import("../features/crossword/repository")>("../features/crossword/repository");
  const cells: import("../features/crossword/types").CrosswordPuzzle["cells"] = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => ({ letter: null, clueNumber: null, acrossClueId: null, downClueId: null })));
  cells[0][0] = { letter: "A", clueNumber: 1, acrossClueId: 0, downClueId: null };
  cells[0][1] = { letter: "B", clueNumber: null, acrossClueId: 0, downClueId: null };
  return {
    ...actual,
    createCrosswordRepository: () => ({
      getByDate: async (date: string) => {
        repositoryDates.values.push(date);
        const puzzleCells = cells.map((row) => row.map((cell) => ({ ...cell })));
        const clues: import("../features/crossword/types").CrosswordPuzzle["clues"] = [
          { id: 0, direction: "across", number: 1, text: "Test answer", hint: "Test hint", answer: "AB", startRow: 0, startCol: 0, length: 2 }
        ];
        if (repositoryDates.hasCrossingClue) {
          puzzleCells[0][0].downClueId = 1;
          puzzleCells[1][0] = { letter: "C", clueNumber: null, acrossClueId: null, downClueId: 1 };
          clues.push({ ...clues[0], id: 1, direction: "down", text: "Crossing answer", answer: "AC" });
        }
        return {
          id: "today-crossword", puzzleNumber: 1, date, size: 9, cells: puzzleCells, clues
        };
      }
    })
  };
});

describe("CrosswordPage", () => {
  afterEach(() => {
    repositoryDates.hasCrossingClue = false;
    vi.unstubAllGlobals();
  });

  it("fills Quick Crossword from the Debug modal and leaves the final answer ready to play", async () => {
    repositoryDates.hasCrossingClue = true;
    const user = userEvent.setup();
    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
    await screen.findByRole("grid", { name: "Crossword grid" });
    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    await user.click(screen.getByRole("button", { name: "Debug" }));
    const dialog = screen.getByRole("dialog", { name: "Debug" });
    await user.click(within(dialog).getByRole("button", { name: "Fill All But One Answer" }));

    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByRole("gridcell", { name: /Row 1, column 2/ })).toHaveTextContent("B");
    expect(screen.getByRole("gridcell", { name: /Row 2, column 1/ })).toHaveClass("is-selected");
    const storage = createCrosswordStorage();
    expect(storage.loadSavedProgress("today-crossword")).toMatchObject({ completedClueIds: [0], completedAt: null });
    await user.keyboard("C");
    expect(storage.loadSavedProgress("today-crossword")?.completedAt).toBeTruthy();
  });

  it("selects a clue from the sidebar while the grid stays playable", async () => {
    vi.stubGlobal("innerWidth", 1536);
    const user = userEvent.setup();
    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
    const sidebar = await screen.findByRole("complementary", { name: "Crossword clues" });
    const actions = screen.getByRole("navigation", { name: "Crossword actions" });
    expect(within(actions).queryByRole("button", { name: "Clues" })).not.toBeInTheDocument();
    const row = within(sidebar).getByRole("button", { name: /Test answer/ });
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

  it("switches between the Clues modal and sidebar when the viewport crosses the cutoff", async () => {
    vi.stubGlobal("innerWidth", 1535);
    const user = userEvent.setup();
    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
    const actions = screen.getByRole("navigation", { name: "Crossword actions" });
    await user.click(await within(actions).findByRole("button", { name: "Clues" }));
    expect(screen.getByRole("dialog", { name: "Clues" })).toBeVisible();
    expect(screen.queryByRole("complementary", { name: "Crossword clues" })).toBeNull();

    const resize = (width: number) => act(() => {
      vi.stubGlobal("innerWidth", width);
      window.dispatchEvent(new Event("resize"));
    });
    resize(1536);
    const sidebar = screen.getByRole("complementary", { name: "Crossword clues" });
    expect(within(sidebar).getByRole("button", { name: /Test answer/ })).toHaveAttribute("aria-current", "true");
    expect(within(actions).queryByRole("button", { name: "Clues" })).toBeNull();
    expect(screen.queryByRole("dialog", { name: "Clues" })).toBeNull();

    resize(390);
    expect(screen.queryByRole("dialog", { name: "Clues" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Crossword clues" })).toBeNull();
    await user.click(within(actions).getByRole("button", { name: "Clues" }));
    await user.click(within(screen.getByRole("dialog", { name: "Clues" })).getByRole("button", { name: /Test answer/ }));
    expect(screen.queryByRole("dialog", { name: "Clues" })).toBeNull();
    expect(screen.getByRole("gridcell", { name: /Row 1, column 1/ })).toHaveClass("is-selected");
  });

  it.each([false, true])("reveals from a navigation flag, keeps earned scores and stays locked after reload with archive=%s", async archive => {
    const user = userEvent.setup();
    const date = archive ? localDateOffset(localDateString(), -1) : localDateString();
    const storage = createCrosswordStorage();
    const saved = emptyProgress({ id: "today-crossword", date, size: 9 });
    saved.entries[0][0] = "A";
    saved.releaseDateScore = archive ? 2 : 0;
    storage.saveProgress(saved);
    const game = <MemoryRouter initialEntries={[`/crossword/${date}`]}><Routes>
      <Route element={<CrosswordPage />} path="/crossword/:date" />
    </Routes></MemoryRouter>;
    const page = render(game);
    const button = await screen.findByRole("button", { name: "Give up" });
    expect(button.querySelector("svg")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Crossword actions" })).toContainElement(button);
    const before = storage.loadProgress({ id: "today-crossword", date, size: 9 });
    await user.click(button);
    const dialog = screen.getByRole("dialog", { name: "Give up?" });
    expect(dialog).toHaveTextContent(`You keep ${archive ? 2 : 0} of 5 points`);
    await user.keyboard("B{Backspace}");
    expect(storage.loadProgress({ id: "today-crossword", date, size: 9 })).toEqual(before);
    await user.click(within(dialog).getByRole("button", { name: "Keep playing" }));
    expect(storage.loadProgress({ id: "today-crossword", date, size: 9 })).toEqual(before);
    await user.click(button);
    await user.click(screen.getByRole("button", { name: "Give up and reveal" }));
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toHaveTextContent(`${archive ? 2 : 0}/5`);
    const ended = storage.loadProgress({ id: "today-crossword", date, size: 9 });
    expect(ended.gaveUpAt).toBeTruthy();
    expect(ended.releaseDateScore).toBe(archive ? 2 : 0);
    expect(ended.entries[0].slice(0, 2)).toEqual(["A", "B"]);
    expect(screen.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    expect(screen.getByRole("gridcell", { name: /Row 1, column 1/ })).toBeDisabled();
    const keyboard = screen.getByRole("group", { name: "Crossword keyboard" });
    expect(within(keyboard).getByRole("button", { name: "A" })).toBeDisabled();
    page.unmount(); render(game);
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toBeInTheDocument();
  });
  beforeEach(() => {
    localStorage.clear();
    repositoryDates.values = [];
  });

  it("loads the daily grid, supports keyboard play, and opens completion", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "QUICK CROSSWORD" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "QUICK CROSSWORD" })).toHaveClass("cw-header-title");
    await screen.findByRole("grid", { name: "Crossword grid" });
    const actions = screen.getByRole("navigation", { name: "Crossword actions" });
    const buttons = within(actions).getAllByRole("button").filter(button => button.classList.contains("bw-game-action"));
    expect(buttons.map(button => button.lastElementChild?.textContent)).toEqual(["Give up", "Hint", "Clues", "Stats", "Rules"]);
    for (const button of buttons) {
      expect(button.firstElementChild).toHaveClass("bw-game-action__icon");
      expect(button.firstElementChild).toHaveAttribute("aria-hidden", "true");
    }
    const hintAction = within(actions).getByRole("button", { name: "Show hint" });
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Tap the info icon at any time to view game instructions");
    expect(screen.queryByRole("dialog", { name: "How to Play" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close tooltip" }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rules" }));
    expect(await screen.findByRole("dialog", { name: "How to Play" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));
    expect(screen.getByRole("grid", { name: "Crossword grid" })).toBeInTheDocument();
    expect(screen.getByText("#1")).toHaveClass("cw-puzzle-issue");
    expect(screen.getByRole("group", { name: "Crossword keyboard" })).toBeInTheDocument();
    await user.click(hintAction);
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
    expect(within(actions).getByRole("button", { name: "Show clue" }).lastElementChild).toHaveTextContent("Clue");

    await user.keyboard("AB");
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByText("NEXT QUICK CROSSWORD IN")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "BACK TO GAME" }));
    const gameShareButton = screen.getByRole("button", { name: "Share result" });
    expect(gameShareButton).toHaveClass("puzzle-result-share__button--compact");
    expect(gameShareButton.closest(".puzzle-result-share--compact")?.parentElement).toHaveClass("cw-game-main");
  });

  it("loads a dated archive route without replacing it with today", async () => {
    render(
      <MemoryRouter initialEntries={["/crossword/2026-08-05"]}>
        <Routes><Route element={<CrosswordPage />} path="/crossword/:date" /></Routes>
      </MemoryRouter>
    );

    await screen.findByRole("grid", { name: "Crossword grid" });
    expect(repositoryDates.values).toContain("2026-08-05");
  });

  it("reopens a completed game with results and sharing available", async () => {
    const date = localDateString();
    const progress = emptyProgress({ id: "today-crossword", date, size: 9 });
    progress.entries[0][0] = "A";
    progress.entries[0][1] = "B";
    progress.completedClueIds = [0];
    progress.completedAt = new Date().toISOString();
    progress.releaseDateScore = 5;
    createCrosswordStorage().saveProgress(progress);

    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);

    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share result" })).toBeInTheDocument();
  });

  it("fits the puzzle and keyboard above the site footer with extra spacing on desktop", async () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/@media \(width > 680px\)\s*\{\s*\.bw-shell\s*\{[^}]*min-height:\s*100dvh;[^}]*\}\s*\.cw-game-controls\s*\{\s*padding-top:\s*18px;/);

    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
    const keyboard = await screen.findByRole("group", { name: "Crossword keyboard" });
    const shell = keyboard.closest(".bw-shell");
    expect(shell?.nextElementSibling).toBe(screen.getByRole("navigation", { name: "Footer" }).closest("footer"));
  });

  it("fits the desktop clue sidebar to its content and caps it at the play area height", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const desktop = new Map<string, string>();
    styles.walkAtRules("media", media => {
      if (media.params !== "(min-width: 700px)") return;
      media.walkRules(".cw-clue-sidebar", rule => {
        rule.walkDecls(decl => { desktop.set(decl.prop, decl.value); });
      });
    });
    expect(desktop.get("position")).toBe("absolute");
    expect(desktop.get("inset-block-start")).toBe("0");
    expect(desktop.get("contain")).toBe("none");
    expect(desktop.get("max-height")).toBe("100%");
    expect(desktop.has("height")).toBe(false);
  });

  it("applies matching highlight spacing to sidebar and modal clue rows", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const rules: string[] = [];
    styles.walkRules(".cw-clue-list section > button", rule => {
      rules.push(rule.toString());
    });
    expect(rules).toEqual([
      expect.stringMatching(/margin-inline: -6px;\s*padding: 12px 9px;/),
      expect.stringMatching(/margin-inline: -4px;\s*padding-inline: 6px;/)
    ]);
  });

  it("uses iOS-aligned compact spacing for the mobile puzzle", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.cw-clue-bar\s*\{[^}]*grid-template-columns:\s*30px 1fr;[^}]*gap:\s*12px;[^}]*padding:\s*10px 16px;/);
    expect(styles).toMatch(/\.cw-page \.cw-header-title\s*\{\s*display:\s*none;/);
    expect(styles).toMatch(/\.cw-page \.cw-game-main\s*\{\s*padding-top:\s*4px;\s*padding-inline:\s*0;/);
    expect(styles).toMatch(/\.cw-page:not\(\.cw-page--weekly\) \.cw-grid\s*\{\s*width:\s*min\(100%, clamp\(245px, calc\(100svh - 320px\), 430px\)\);/);
    expect(styles).toMatch(/\.cw-page--weekly \.cw-grid--weekly\s*\{\s*width:\s*min\(100%, clamp\(260px, calc\(100svh - 320px\), 500px\)\);/);
  });

  it("adds vertical spacing between game action icons and labels", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.bw-icon-button\.bw-game-action\s*\{[^}]*row-gap:\s*6px;/);
  });

  it("reserves space for the lowered web game action rows", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toContain("--bw-game-actions-offset: 14px;");
    expect(styles).toContain("--bw-game-actions-bottom: calc(var(--bw-game-action-height) + var(--bw-game-actions-offset));");
    expect(styles).toMatch(/\.bw-game-header--offset\s*\{[^}]*padding-top:[^;]*var\(--bw-game-actions-bottom\)/);
    expect(styles).toMatch(/\.cw-page \.bw-game-header--offset\s*\{[^}]*padding-top:[^;]*var\(--bw-game-actions-offset\)/);
    expect(styles).toMatch(/\.anagram-header > nav\s*\{[^}]*margin-top:\s*var\(--bw-game-actions-offset\)/);
  });

  it("uses the rendered grid edge to centre the clue list after a resize", async () => {
    let notifyResize!: () => void;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) { notifyResize = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    try {
      const page = render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
      const grid = await screen.findByRole("grid", { name: "Crossword grid" });
      expect(observe).toHaveBeenCalledWith(grid);
      vi.spyOn(grid, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 408, 408));
      notifyResize();
      const layout = grid.closest<HTMLElement>(".cw-play-layout");
      expect(layout?.style.getPropertyValue("--cw-grid-width")).toBe("408px");
      page.unmount();
      expect(disconnect).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lets the desktop grid grow into the remaining space above the keyboard", async () => {
    vi.stubGlobal("innerWidth", 1536);
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const sizingRules = new Map<string, string>();
    styles.walkAtRules("media", (media) => {
      if (media.params !== "(min-width: 700px) and (min-height: 700px)") return;
      media.walkRules((rule) => {
        rule.walkDecls((declaration) => {
          sizingRules.set(`${rule.selector} ${declaration.prop}`, declaration.value);
        });
      });
    });
    expect(sizingRules.get(".cw-page .bw-shell height")).toBe("100dvh");
    expect(sizingRules.get(".cw-grid-frame flex")).toBe("1 0 245px");
    expect(sizingRules.get(".cw-grid-frame container-type")).toBe("size");
    expect(sizingRules.get(".cw-grid-frame > .cw-grid width")).toBe("min(100cqi, 100cqb, 650px)");

    render(<MemoryRouter><CrosswordPage /></MemoryRouter>);
    const grid = await screen.findByRole("grid", { name: "Crossword grid" });
    expect(grid.parentElement).toHaveClass("cw-grid-frame");
    const column = grid.closest(".cw-play-column");
    expect(column?.firstElementChild).toBe(screen.getByRole("button", { name: /^Current clue/ }));
    expect(column?.lastElementChild).toContainElement(screen.getByRole("group", { name: "Crossword keyboard" }));
    expect(column?.nextElementSibling).toBe(screen.getByRole("complementary", { name: "Crossword clues" }));
    const css = new Map<string, string>();
    styles.walkRules(".cw-play-layout", rule => {
      rule.walkDecls(decl => { css.set(decl.prop, decl.value); });
    });
    expect(css.get("grid-template-columns")).toBe("minmax(0, 1fr) var(--cw-grid-width, var(--cw-play-width)) minmax(0, 1fr)");
  });
});
