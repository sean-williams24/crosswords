import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "postcss";
import { localDateOffset, localDateString } from "../features/backword/date";
import { BackwordPage } from "./BackwordPage";
import { createBackwordStorage } from "../features/backword/storage";
import { BACKWORD_RULES_VERSION, emptyProgress } from "../features/backword/engine";
import { BACKWORD_GUESS_PROMPT } from "../features/backword/onboarding";
import { backwordDashboardStatus } from "../features/home/backwordStatus";
import { backwordCloudRecord } from "../features/sync/progressSync";

it("rounds the top corners of compact game statistics and completion sheets", () => {
  const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
  const root = parse(css);
  const compact = root.nodes.find((node) => node.type === "atrule" && node.name === "media" && node.params === "(max-width: 699px)" && node.toString().includes(".midword-dialog--stats"));
  expect(compact?.toString()).toMatch(/\.bw-stats-modal,\s*\.bw-completion-modal,\s*\.midword-dialog--stats,\s*\.anagram-dialog--stats,\s*\.anagram-dialog--completion\s*\{\s*border-radius:\s*28px 28px 0 0;/);
});

const repositoryDates = vi.hoisted(() => ({ values: [] as string[] }));
const wordValidator = vi.hoisted(() => vi.fn());
const sync = vi.hoisted(() => ({
  user: null as { id: string } | null,
  fetchGameProgress: vi.fn(),
  queueAndDebounce: vi.fn()
}));

vi.mock("../features/auth/AuthProvider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/auth/AuthProvider")>();
  return { ...actual, useAuth: () => ({ ...actual.useAuth(), user: sync.user }) };
});

vi.mock("../features/sync/progressSync", async (importOriginal) => ({
  ...await importOriginal<typeof import("../features/sync/progressSync")>(),
  fetchGameProgress: sync.fetchGameProgress,
  queueAndDebounce: sync.queueAndDebounce
}));

vi.mock("../features/backword/repository", async () => {
  const actual = await vi.importActual<typeof import("../features/backword/repository")>(
    "../features/backword/repository"
  );
  return {
    ...actual,
    createBackwordRepository: () => ({
      getByDate: async (date: string) => {
        repositoryDates.values.push(date);
        return { id: "today", puzzleNumber: 7, date, word: "CASTLE", clue: "Fortress" };
      }
    })
  };
});

vi.mock("../features/backword/wordValidator", () => ({
  isValidEnglishWord: wordValidator
}));

function renderGame() {
  return render(
    <MemoryRouter initialEntries={["/backword"]}>
      <BackwordPage />
    </MemoryRouter>
  );
}

async function dismissOnboarding(user: ReturnType<typeof userEvent.setup>, remainingSteps: number) {
  for (let index = 0; index < remainingSteps; index += 1) {
    const button = await screen.findByRole("button", { name: /^OK:/ });
    await user.click(button);
    await waitFor(() => expect(screen.queryByRole("button", { name: button.getAttribute("aria-label") ?? "" })).not.toBeInTheDocument());
  }
}

function enterGuess(letters: string) {
  for (const key of letters) fireEvent.keyDown(window, { key });
  fireEvent.keyDown(window, { key: "Enter" });
}

describe("Backword browser game", () => {
  it.each([0, 2])("offers a navigation flag, preserving %s guesses and the terminal result on reload", async count => {
    const user = userEvent.setup();
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    const date = localDateString();
    storage.saveProgress({ ...emptyProgress(date), guesses: Array(count).fill("BOTTLE") });
    const page = renderGame();
    await screen.findByText("FORTRESS");
    const button = screen.getByRole("button", { name: "Give up" });
    expect(screen.getByRole("navigation", { name: "Backword actions" })).toContainElement(button);
    expect(button.querySelector("svg")).toBeInTheDocument();
    const keyboard = screen.getByRole("group", { name: "Backword keyboard" });
    const before = storage.loadProgress(date);
    await user.click(button);
    const confirmation = screen.getByRole("dialog", { name: "Give up?" });
    await user.keyboard("CASTLE");
    expect(storage.loadProgress(date)).toEqual(before);
    await user.click(within(confirmation).getByRole("button", { name: "Keep playing" }));
    expect(storage.loadProgress(date)).toEqual(before);
    await user.click(button);
    await user.click(screen.getByRole("button", { name: "Give up and reveal" }));
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toHaveTextContent("The answer was...");
    expect(document.querySelector(".bw-game-explainer")).toHaveTextContent("You gave up, the answer was...");
    expect(document.querySelector(".bw-clue")?.nextElementSibling).toHaveClass("bw-game-explainer");
    expect(document.querySelector(".bw-game-explainer br")).toBeNull();
    expect(document.querySelectorAll(".bw-guess-counter .is-failed")).toHaveLength(5);
    const answerCells = document.querySelectorAll(".bw-letter-row > .is-failed");
    expect(answerCells).toHaveLength(6);
    expect(document.querySelector(".bw-letter-row > .is-correct")).not.toBeInTheDocument();
    expect(Array.from(answerCells, cell => cell.textContent).join("")).toBe("CASTLE");
    expect(storage.loadProgress(date)).toMatchObject({ outcome: "failed", guesses: before.guesses });
    expect(backwordDashboardStatus()).toMatchObject({ label: "Gave up" });
    expect(screen.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    expect(within(keyboard).getByRole("button", { name: "A" })).toBeDisabled();
    page.unmount(); renderGame();
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toBeInTheDocument();
  });
  beforeEach(() => {
    localStorage.clear();
    repositoryDates.values = [];
    sync.user = null;
    sync.fetchGameProgress.mockReset().mockResolvedValue(null);
    sync.queueAndDebounce.mockClear();
    wordValidator.mockReturnValue(true);
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vi.fn() });
  });

  it("uses the iOS logo asset and provides the game navigation menu", async () => {
    renderGame();

    await screen.findByText("FORTRESS");
    const logo = screen.getByRole("img", { name: "Backword" });
    expect(logo).toHaveAttribute("src", "/brand/backword-logo.png");
    expect(logo).toHaveClass("bw-logo--large");
    const masthead = screen.getByRole("banner");
    const main = screen.getByRole("main");
    expect(masthead.nextElementSibling).toBe(main);
    expect(main.firstElementChild).toHaveClass("game-title-spacing");
    expect(main.firstElementChild).toContainElement(logo);
    expect(main.firstElementChild).toContainElement(screen.getByText("Puzzle #7"));
    expect(within(masthead).getByRole("navigation", { name: "Backword actions" })).toBeInTheDocument();
    expect(within(masthead).getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
    expect(within(masthead).getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
  });

  it.each(["active", "completed", "archive"])("scrolls the logo and issue with the clue for %s games while keeping navigation and controls outside", async state => {
    const date = state === "archive" ? localDateOffset(localDateString(), -1) : localDateString();
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    if (state === "completed") {
      storage.saveProgress({ ...emptyProgress(date), guesses: ["CASTLE"], outcome: "won", completedAt: new Date().toISOString() });
    }
    if (state === "archive") {
      render(<MemoryRouter initialEntries={[`/backword/${date}`]}><Routes>
        <Route path="/backword/:date" element={<BackwordPage />} />
      </Routes></MemoryRouter>);
    } else renderGame();
    await screen.findByText("FORTRESS");
    const main = screen.getByRole("main");
    const shell = within(main.parentElement!);
    const title = within(main).getByRole("heading", { name: "Backword" }).closest(".backword-title")!;
    expect(main.firstElementChild).toBe(title);
    expect(title).toContainElement(within(main).getByText("Puzzle #7"));
    expect(screen.getAllByRole("img", { name: "Backword", exact: true })).toHaveLength(1);
    expect(title.compareDocumentPosition(within(main).getByText("FORTRESS")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main).not.toContainElement(shell.getByRole("banner"));
    expect(main).not.toContainElement(shell.getByRole("group", { name: "Backword keyboard" }));
    expect(main).not.toContainElement(shell.getByLabelText(/of 70 Backword points/));
    expect(repositoryDates.values).toContain(date);
  });

  it("explains the game below the logo and above the clue", async () => {
    renderGame();

    const clue = await screen.findByText("FORTRESS");
    const explainer = document.querySelector(".bw-game-explainer")!;
    const logo = screen.getByRole("img", { name: "Backword" });

    expect(explainer).toHaveTextContent(/^Guess the six-letter word in five tries$/);
    expect(explainer.querySelector("br")).toBeNull();
    expect(explainer.closest("main")).toHaveClass("bw-game-main");
    expect(logo.compareDocumentPosition(explainer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(explainer.compareDocumentPosition(clue) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("hides the introduction after playing on seven distinct local days, including today's archive guess", async () => {
    const date = localDateString();
    const archive = localDateOffset(date, -30);
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    storage.recordPlayDays(Array.from({ length: 6 }, (_, index) => localDateOffset(date, -index - 1)));
    render(
      <MemoryRouter initialEntries={[`/backword/${archive}`]}>
        <Routes><Route element={<BackwordPage />} path="/backword/:date" /></Routes>
      </MemoryRouter>
    );
    await screen.findByText("FORTRESS");
    expect(screen.getByText(BACKWORD_GUESS_PROMPT)).toBeInTheDocument();

    wordValidator.mockReturnValue(false);
    enterGuess("XXXXXX");
    expect(screen.getByText(BACKWORD_GUESS_PROMPT)).toBeInTheDocument();
    expect(storage.hasPlayedForSevenDays()).toBe(false);

    wordValidator.mockReturnValue(true);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.queryByText(BACKWORD_GUESS_PROMPT)).not.toBeInTheDocument();
    expect(storage.hasPlayedForSevenDays()).toBe(true);
    expect(storage.loadProgress(archive).guesses).toEqual(["XXXXXX"]);
  });

  it("centres the clue above the answer tiles with extra space before the guess counter", async () => {
    renderGame();

    const clue = await screen.findByText("FORTRESS");
    expect(clue).toHaveTextContent("Clue: FORTRESS");
    expect(clue.nextElementSibling).toHaveClass("bw-guess-counter");
    const answer = clue.closest("main")!.querySelector(".bw-answer-input");
    expect(answer).toBeInTheDocument();
    expect(clue.compareDocumentPosition(answer!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // JSDOM has no layout engine; verify the rendered clue's alignment and spacing.
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const style = document.createElement("style");
    styles.walkRules((rule) => {
      if (rule.parent?.type === "root" && rule.selector === ".bw-clue") {
        style.textContent += rule.toString();
      }
    });
    document.head.append(style);
    try {
      expect(getComputedStyle(clue).textAlign).toBe("center");
      expect(getComputedStyle(clue).marginBottom).toBe("24px");
    } finally {
      style.remove();
    }
  });

  it("loads a dated archive route without replacing it with today", async () => {
    render(
      <MemoryRouter initialEntries={["/backword/2026-08-03"]}>
        <Routes><Route element={<BackwordPage />} path="/backword/:date" /></Routes>
      </MemoryRouter>
    );

    await screen.findByText("FORTRESS");
    expect(repositoryDates.values).toContain("2026-08-03");
    expect(repositoryDates.values).not.toContain(localDateString());
  });

  it("reopens a completed game with results and sharing available", async () => {
    const date = localDateString();
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      [date]: {
        schemaVersion: 1,
        date,
        guesses: ["CASTLE"],
        completedAt: new Date().toISOString(),
        outcome: "won"
      }
    }));

    renderGame();

    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(document.querySelector(".bw-clue")?.nextElementSibling).toHaveTextContent("Solved in 1 guess...");
    expect(screen.getByRole("button", { name: "Share result" })).toBeInTheDocument();
  });

  it("shows plural guesses for a saved solve", async () => {
    const date = localDateString();
    createBackwordStorage().saveProgress({ ...emptyProgress(date), guesses: ["BOTTLE", "CASTLE"], outcome: "won", completedAt: new Date().toISOString() });
    renderGame();
    await screen.findByRole("dialog", { name: "Solved!" });
    expect(document.querySelector(".bw-clue")?.nextElementSibling).toHaveTextContent("Solved in 2 guesses...");
    const history = screen.getByRole("region", { name: "Previous guesses" });
    expect(within(history).getByLabelText("BOTTLE")).toBeInTheDocument();
    expect(within(history).queryByLabelText("CASTLE")).not.toBeInTheDocument();
  });

  it("shows the failure message below the clue after five wrong guesses", async () => {
    const date = localDateString();
    createBackwordStorage().saveProgress({ ...emptyProgress(date), guesses: Array(5).fill("BOTTLE"), outcome: "failed", completedAt: new Date().toISOString() });
    renderGame();
    await screen.findByRole("dialog", { name: "Not this time" });
    expect(document.querySelector(".bw-clue")?.nextElementSibling).toHaveTextContent("Not this time, the answer was...");
  });

  it("opens and closes a menu with game and legal routes", async () => {
    const user = userEvent.setup();
    renderGame();

    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const menu = screen.getByRole("dialog", { name: "Game navigation" });
    expect(menu).toBeInTheDocument();
    expect(within(menu).queryByText("MENU")).not.toBeInTheDocument();
    expect(within(menu).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(menu).getByRole("link", { name: "Backword" })).toHaveAttribute("href", "/backword");
    expect(within(menu).getByRole("link", { name: "Quick Crossword" })).toHaveAttribute("href", "/crossword");
    expect(within(menu).getByRole("link", { name: "Pro Crossword" })).toHaveAttribute("href", "/pro?return_to=%2Fweekly-crossword");
    expect(within(menu).getByRole("link", { name: "Archive" })).toHaveAttribute("href", "/pro?return_to=%2Farchive");
    expect(within(menu).getByRole("link", { name: "Info" })).toHaveAttribute("href", "/info");
    expect(within(menu).getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(within(menu).getByLabelText("Download Intervls on the App Store").parentElement).toHaveClass(
      "bw-menu-store-badge"
    );
    expect(within(menu).getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    expect(within(menu).getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");

    await user.click(screen.getByRole("button", { name: "Close game menu" }));
    expect(screen.queryByRole("dialog", { name: "Game navigation" })).not.toBeInTheDocument();
  });

  it("renders the score progress and keyboard within the game controls", async () => {
    const { container } = renderGame();

    expect(await screen.findByText("FORTRESS")).toHaveClass("bw-clue");
    expect(container.querySelector(".bw-onboarding-deck")).toBeInTheDocument();
    expect(container.querySelector(".bw-explainer-card")).not.toBeInTheDocument();
    await screen.findByRole("group", { name: "Backword keyboard" });
    const controls = container.querySelector(".bw-game-controls");
    expect(controls?.querySelector(".bw-game-score")).toHaveClass("bw-game-score--keyboard-width");
    expect(controls?.querySelector(".bw-keyboard")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share result" })).not.toBeInTheDocument();
  });

  it.each([
    ["two guesses", ["STACKS", "STANCE"]],
    ["four guesses", ["STACKS", "STANCE", "PLANET", "MASTER"]]
  ])("fits the game above the site footer with %s", async (_label, guesses) => {
    const date = localDateString();
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      [date]: {
        schemaVersion: 1,
        date,
        guesses,
        completedAt: null,
        outcome: "inProgress"
      }
    }));
    renderGame();

    const history = await screen.findByRole("region", { name: "Previous guesses" });
    const main = history.closest("main");
    const shell = main!.parentElement!;
    expect(shell).toHaveClass("bw-shell--backword");
    expect(main?.nextElementSibling).toContainElement(screen.getByLabelText("0 of 70 Backword points"));
    expect(shell.nextElementSibling).toBe(screen.getByRole("navigation", { name: "Footer" }).closest("footer"));

    // JSDOM has no layout engine; check the effective flex sizing rules instead.
    const style = document.createElement("style");
    style.textContent = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    document.head.append(style);
    try {
      expect(getComputedStyle(shell.parentElement!).height).toBe("");
      expect(getComputedStyle(shell).height).toBe("100dvh");
      expect(getComputedStyle(shell).flexShrink).toBe("0");
      expect(getComputedStyle(main!).overflowY).toBe("auto");
      expect(getComputedStyle(main!).paddingTop).toBe("0px");
      expect(main!.firstElementChild).toContainElement(screen.getByText("Puzzle #7"));
      expect(main!.firstElementChild).toContainElement(screen.getByRole("img", { name: "Backword" }));
      expect(getComputedStyle(main!).paddingBottom).toBe("40px");
      const fade = Array.from(style.sheet!.cssRules).find(rule =>
        rule instanceof CSSStyleRule && rule.selectorText === ".bw-game-controls--fade::before"
      ) as CSSStyleRule;
      expect(main!.nextElementSibling).toHaveClass("bw-game-controls--fade");
      expect(fade.style.getPropertyValue("height")).toBe("32px");
      expect(fade.style.getPropertyValue("background")).toContain("linear-gradient");
      expect(fade.style.getPropertyValue("pointer-events")).toBe("none");
    } finally {
      style.remove();
    }
  });

  it("expands and collapses the shared Submit control above the keyboard as input changes", async () => {
    const user = userEvent.setup();
    renderGame();
    const bar = await screen.findByLabelText("0 of 70 Backword points");
    const transition = bar.nextElementSibling;
    const keyboard = screen.getByRole("group", { name: "Backword keyboard" });
    expect(transition).toHaveClass("game-submit");
    expect(transition?.nextElementSibling).toBe(keyboard);
    expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();

    await user.keyboard("CASTLE");
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(transition).toHaveClass("game-submit--visible");
    expect(transition).toContainElement(submit);
    await user.keyboard("{Backspace}");
    expect(transition).not.toHaveClass("game-submit--visible");
    expect(submit).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();

    await user.keyboard("E");
    expect(screen.getByRole("button", { name: "Submit" })).toBe(submit);
    await user.click(submit);
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
  });

  it("uses the iOS semantic treatment for Backword letter cells", async () => {
    const { container } = renderGame();

    await screen.findByText("FORTRESS");
    const cells = container.querySelectorAll(".bw-letter-row > span");
    expect(cells).toHaveLength(6);
    expect(cells[0]).toHaveClass("is-empty", "is-cursor");

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toContain("--bw-cell-accent: #2979ff;");
    expect(styles).toContain("background: rgb(var(--app-surface-rgb) / 50%);");
    expect(styles).toContain("color: rgb(var(--app-text-secondary-rgb) / 40%);");
    const correctCells = parse(styles).nodes.find((node) => node.type === "rule" && node.selectors.includes(".bw-letter-cell.is-correct"));
    expect(correctCells).toMatchObject({
      selectors: [".bw-letter-cell.is-correct", ".bw-letter-row > .is-won"],
      nodes: expect.arrayContaining([
        expect.objectContaining({ prop: "border-color", value: "rgb(var(--app-correct-rgb) / 60%)" }),
        expect.objectContaining({ prop: "background", value: "rgb(var(--app-correct-rgb) / 15%)" })
      ])
    });
    expect(styles).toMatch(/\.bw-guess-row > \.is-correct\s*\{\s*border-color:\s*rgb\(var\(--bw-cell-accent-rgb\) \/ 75%\);\s*color:\s*var\(--bw-correct\);\s*\}/);
    expect(styles).toMatch(/\.bw-letter-cell,\s*\.bw-guess-row > span\s*\{[^}]*width:\s*var\(--bw-tile-size\);[^}]*aspect-ratio:\s*1;/);
    expect(styles).toMatch(/\.bw-letter-cell\.is-bonus\s*\{[^}]*border:\s*2px solid var\(--bw-solved-gold\)/);
    expect(styles).toMatch(/\.bw-letter-cell\.is-new\s*\{\s*animation:\s*bw-locked-letter-flash/);
    expect(styles).toMatch(/\.bw-letter-cell\.is-bonus\.is-new\s*\{\s*animation:\s*bw-free-letter-bounce/);
    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.bw-letter-cell\.is-new,\s*\.bw-letter-cell\.is-bonus\.is-new\s*\{\s*animation:\s*none;/);
    expect(styles).toContain(".bw-letter-row > .is-failed { border-color: rgb(236 84 84 / 75%); color: var(--bw-primary); background: rgb(236 84 84 / 15%); }");
    expect(styles).toMatch(/\.puzzle-result-share__button--compact\s*\{[^}]*min-height:\s*44px;[^}]*border-radius:\s*6px;/);
    expect(styles).toMatch(/\.puzzle-result-share--compact\s*\{[^}]*z-index:\s*4;[^}]*pointer-events:\s*auto;/);
    expect(styles).toMatch(/@media \(min-width: 700px\)\s*\{[\s\S]*?\.puzzle-result-share--compact\s*\{[^}]*position:\s*fixed;[^}]*top:\s*calc\(env\(safe-area-inset-top\) \+ var\(--game-masthead-height\) \+ 6px\);[^}]*bottom:\s*auto;/);
  });

  it("shows a persisted staggered onboarding deck without an immediate explainer after dismissal", async () => {
    const user = userEvent.setup();
    const first = renderGame();

    expect(await screen.findByRole("region", { name: "How to play Backword" })).toBeInTheDocument();
    expect(screen.getByText(BACKWORD_GUESS_PROMPT)).toHaveClass("bw-game-explainer");
    expect(screen.getByRole("article")).toHaveTextContent("Get a letter in the right spot and it stays locked in");
    expect(screen.getByRole("article")).toHaveClass("is-top");
    expect(document.querySelectorAll(".bw-onboarding-card")).toHaveLength(3);
    expect(document.querySelectorAll(".bw-onboarding-card[aria-hidden='true']")).toHaveLength(2);

    const firstButton = screen.getByRole("button", { name: "OK: Get a letter in the right spot and it stays locked in" });
    await user.click(firstButton);
    await waitFor(() => expect(firstButton).not.toBeInTheDocument());
    const freeRevealsButton = { name: /^OK: If fewer than three correct letters/ };
    expect(screen.getByRole("button", freeRevealsButton)).toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(createBackwordStorage().loadSettings().hasSeenInstructionsTip).toBe(true);
    first.unmount();

    renderGame();
    expect(await screen.findByRole("button", freeRevealsButton)).toBeInTheDocument();
    await dismissOnboarding(user, 2);
    expect(document.querySelector(".bw-explainer-card")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "How to play Backword" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("shows the info tooltip when the deck appears and does not replay it after dismissal", async () => {
    const user = userEvent.setup();
    const first = renderGame();

    expect(await screen.findByRole("region", { name: "How to play Backword" })).toBeInTheDocument();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Tap the info icon at any time to view game information and toggle difficulty");
    await user.click(screen.getByRole("button", { name: "Close tooltip" }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    first.unmount();

    renderGame();
    await screen.findByText("FORTRESS");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it.each([false, true])("shows the stuck hint only after 30 seconds when onboarding is complete: %s", async (hasSeenOnboarding) => {
    localStorage.setItem("backword:web:settings:v1", JSON.stringify({
      schemaVersion: 1,
      mode: "easy",
      hasSeenOnboarding,
      lastSeenRulesVersion: BACKWORD_RULES_VERSION,
      hasSeenInstructionsTip: true
    }));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let game: ReturnType<typeof renderGame> | undefined;
    try {
      await act(async () => { game = renderGame(); });
      expect(screen.getByText("FORTRESS")).toBeInTheDocument();
      expect(document.querySelector(".bw-explainer-card")).not.toBeInTheDocument();

      await act(async () => { vi.advanceTimersByTime(29_999); });
      expect(document.querySelector(".bw-explainer-card")).not.toBeInTheDocument();
      await act(async () => { vi.advanceTimersByTime(1); });

      const hint = screen.queryByText("If you're stuck, try any six-letter word");
      if (hasSeenOnboarding) {
        expect(hint).toBeInTheDocument();
        expect(hint?.previousElementSibling).toHaveTextContent("💡");
        for (const key of "XXXXXX") fireEvent.keyDown(window, { key });
        fireEvent.keyDown(window, { key: "Enter" });
        expect(document.querySelector(".bw-explainer-card")).not.toBeInTheDocument();
        await act(async () => { vi.advanceTimersByTime(30_000); });
        expect(document.querySelector(".bw-explainer-card")).not.toBeInTheDocument();
      } else {
        expect(hint).not.toBeInTheDocument();
        expect(screen.getByRole("region", { name: "How to play Backword" })).toBeInTheDocument();
      }
    } finally {
      game?.unmount();
      vi.useRealTimers();
    }
  });

  it("shows the flag reminder for six seconds, restores the stuck hint, and restarts the countdown on a guess", async () => {
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let game: ReturnType<typeof renderGame> | undefined;
    try {
      await act(async () => { game = renderGame(); });
      const hint = "If you're stuck, try any six-letter word";
      const reminder = "Tap the flag to give up if you're out of ideas";
      act(() => vi.advanceTimersByTime(59_999));
      expect(screen.getByText(hint)).toBeInTheDocument();
      expect(screen.queryByText(reminder)).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole("status")).toHaveTextContent(reminder);
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(5_999));
      expect(screen.getByText(reminder)).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole("status")).toHaveTextContent(hint);
      enterGuess("XXXXXX");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      act(() => vi.advanceTimersByTime(60_000));
      expect(screen.getByText(reminder)).toBeInTheDocument();
      enterGuess("YYYYYY");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    } finally {
      game?.unmount();
      vi.useRealTimers();
    }
  });

  it("animates bonus letters and announces each award for six seconds", async () => {
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let game: ReturnType<typeof renderGame> | undefined;
    try {
      await act(async () => { game = renderGame(); });
      for (const key of "CXXXXX") fireEvent.keyDown(window, { key });
      expect(document.querySelector(".bw-letter-row .has-letter")).toHaveTextContent("C");
      expect(document.querySelector(".bw-letter-row .is-correct")).not.toBeInTheDocument();
      fireEvent.keyDown(window, { key: "Enter" });
      expect(document.querySelector(".bw-letter-row .is-correct.is-new")).toHaveTextContent("C");
      expect(document.querySelectorAll(".bw-guess-row .is-correct")).toHaveLength(1);
      expect(document.querySelector(".bw-guess-row .is-correct")).toHaveTextContent("C");
      expect(document.querySelector(".bw-letter-row .is-bonus")).not.toBeInTheDocument();
      enterGuess("YYYYY");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      enterGuess("ZZZZZ");
      const firstBonus = screen.getByRole("img", { name: "E, free letter" });
      expect(firstBonus).toHaveClass("is-bonus", "is-new");
      expect(firstBonus).not.toHaveClass("is-correct");
      expect(screen.getByRole("status")).toHaveTextContent("Free letter revealed");
      const firstAnnouncement = screen.getByText("Free letter revealed");
      expect(firstAnnouncement.compareDocumentPosition(screen.getByRole("region", { name: "Previous guesses" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      act(() => vi.advanceTimersByTime(2_000));
      expect(firstBonus).not.toHaveClass("is-new");

      enterGuess("VVVV");
      expect(screen.getByRole("img", { name: "L, free letter" })).toHaveClass("is-bonus", "is-new");
      expect(firstBonus).toHaveClass("is-bonus");
      expect(firstAnnouncement).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(5_999));
      expect(screen.getByRole("status")).toHaveTextContent("Free letter revealed");
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(firstBonus).toHaveClass("is-bonus");

      game?.unmount();
      await act(async () => { game = renderGame(); });
      const restoredMatches = document.querySelectorAll(".bw-letter-row .is-correct");
      expect(Array.from(restoredMatches, (cell) => cell.textContent)).toEqual(["C"]);
      expect(restoredMatches[0]).not.toHaveClass("is-new");
      expect(screen.getByRole("img", { name: "E, free letter" })).not.toHaveClass("is-new");
      expect(screen.getByRole("img", { name: "L, free letter" })).not.toHaveClass("is-new");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    } finally {
      game?.unmount();
      vi.useRealTimers();
    }
  });

  it.each([false, true])("replays synced bonus letters only on a board without local edits (edited: %s)", async (edited) => {
    sync.user = { id: "player" };
    const date = localDateString();
    const storage = createBackwordStorage(localStorage, { userId: sync.user.id });
    storage.markInstructionsSeen(storage.loadSettings());
    const saved = { ...emptyProgress(date), guesses: ["CXXXXX", "CYYYYY"] };
    storage.saveProgress(saved);
    const remote = { ...saved, guesses: [...saved.guesses, "CZZZZZ", "CVVVVE"] };
    let deliver!: (record: ReturnType<typeof backwordCloudRecord>) => void;
    sync.fetchGameProgress.mockReturnValueOnce(new Promise((resolve) => { deliver = resolve; }));
    renderGame();

    await screen.findByText("FORTRESS");
    expect(sync.fetchGameProgress).toHaveBeenCalledWith("player", "backword", date, expect.any(AbortSignal));
    if (edited) enterGuess("MMMMM");
    await act(async () => deliver(backwordCloudRecord(remote)));

    const freeLetter = screen.getByRole("img", { name: "E, free letter" });
    expect(freeLetter).toHaveClass("is-bonus");
    if (edited) {
      expect(screen.queryByRole("img", { name: "L, free letter" })).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Free letter revealed");
      expect(storage.loadProgress(date).guesses).toEqual([...saved.guesses, "CMMMMM"]);
      expect(sync.queueAndDebounce).toHaveBeenCalledWith("player", expect.objectContaining({ game_type: "backword" }));
    } else {
      expect(screen.getByRole("img", { name: "L, free letter" })).not.toHaveClass("is-new");
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(storage.loadProgress(date).guesses).toEqual(remote.guesses);
      expect(sync.queueAndDebounce).not.toHaveBeenCalled();
    }
  });

  it("replays saved guesses in Hard Mode and removes a bonus that was never guessed", async () => {
    const user = userEvent.setup();
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    const date = localDateString();
    storage.saveProgress({ ...emptyProgress(date), guesses: ["CXXXXX", "CYYYYY", "CZZZZZ"] });
    const { container } = renderGame();
    await screen.findByRole("img", { name: "E, free letter" });
    await user.keyboard("A");
    await user.click(screen.getByRole("button", { name: "Rules" }));
    await user.click(screen.getByRole("switch", { name: "Hard Mode" }));
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));
    expect(container.querySelector(".bw-letter-row")).toHaveTextContent(/^C_____$/);
    expect(screen.queryByRole("img", { name: "E, free letter" })).not.toBeInTheDocument();
  });

  it("prompts players to submit when replay has filled every cell, even after seven days", async () => {
    const user = userEvent.setup();
    const storage = createBackwordStorage();
    storage.markInstructionsSeen(storage.loadSettings());
    const date = localDateString();
    storage.recordPlayDays(Array.from({ length: 7 }, (_, index) => localDateOffset(date, -index)));
    storage.saveProgress({ ...emptyProgress(date), guesses: ["CAXXXX", "CAXXLE", "XXSTLE"] });
    renderGame();

    expect(await screen.findByText(/All letters are revealed/)).toBeInTheDocument();
    expect(screen.queryByText(BACKWORD_GUESS_PROMPT)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(storage.loadProgress(date)).toMatchObject({ outcome: "won", guesses: ["CAXXXX", "CAXXLE", "XXSTLE", "CASTLE"] });
  });

  it("keeps the full instructions sheet manual during inline onboarding and persists mode changes", async () => {
    const user = userEvent.setup();
    const { container } = renderGame();

    expect(await screen.findByRole("region", { name: "How to play Backword" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "How to Play" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rules" }));
    const instructions = await screen.findByRole("dialog", { name: "How to Play" });
    expect(instructions).toHaveTextContent(BACKWORD_GUESS_PROMPT);
    expect(instructions).toHaveTextContent("Get a letter in the right spot and it stays locked in");
    const matches = within(instructions).getByText(/a guess of BANTER reveals B and N/);
    expect(Array.from(matches.nextElementSibling!.querySelectorAll(".is-correct"), (cell) => cell.textContent)).toEqual(["B", "N"]);
    const thirdGuess = within(instructions).getByText("Wrong guess 3 adds E for free");
    expect(thirdGuess.nextElementSibling?.querySelector(".is-bonus")).toHaveTextContent("E");
    const fourthGuess = within(instructions).getByText("Wrong guess 4 adds L for free");
    expect(Array.from(fourthGuess.nextElementSibling!.querySelectorAll(".is-bonus"), (cell) => cell.textContent)).toEqual(["L", "E"]);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Hard Mode" })).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));
    expect(await screen.findByText("FORTRESS")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "C" }));
    expect(container.querySelector(".bw-letter-row")?.textContent).toContain("C");

    await user.click(screen.getByRole("button", { name: "Rules" }));
    await user.click(screen.getByRole("switch", { name: "Hard Mode" }));
    expect(screen.getByRole("switch", { name: "Hard Mode" })).toBeChecked();
    const hardInstructions = screen.getByRole("dialog", { name: "How to Play" });
    expect(hardInstructions).toHaveTextContent("Only letters you guess in the correct position are revealed. No free letters given.");
    expect(within(hardInstructions).queryByText(/Wrong guess [34] adds/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));

    expect(container.querySelector(".bw-letter-row")?.textContent).not.toContain("C");
    expect(JSON.parse(localStorage.getItem("backword:web:settings:v1") ?? "{}").mode).toBe("normal");
  });

  it("supports keyboard play, saves a win, and opens the completion stats", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText }
    });
    renderGame();

    wordValidator.mockReturnValue(false);
    await user.keyboard("CASTLE{Enter}");

    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(screen.getByText("... in 1 guess")).toBeInTheDocument();
    expect(screen.getByText("5/70")).toBeInTheDocument();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Previous guesses" })).not.toBeInTheDocument();
    const shareButton = within(screen.getByRole("dialog", { name: "Solved!" })).getByRole("button", { name: "Share result" });
    expect(shareButton).toBeInTheDocument();
    expect(document.querySelector(".puzzle-result-share__preview")).not.toBeInTheDocument();
    expect(shareButton.compareDocumentPosition(document.querySelector(".bw-distribution") as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(shareButton);
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("I solved Backword #7"));
    expect(writeText).toHaveBeenCalledWith(expect.not.stringContaining("CASTLE"));
    expect(screen.getByText("Result copied to clipboard")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "BACK TO GAME" }));
    const gameShareButton = screen.getByRole("button", { name: "Share result" });
    expect(gameShareButton).toHaveClass("puzzle-result-share__button--compact");
    expect(gameShareButton.closest(".puzzle-result-share--compact")?.parentElement).toHaveClass("bw-game-main");

    const stored = JSON.parse(localStorage.getItem("backword:web:progress:v1") ?? "{}");
    expect(stored[localDateString()]).toMatchObject({ outcome: "won", guesses: ["CASTLE"] });
  });

  it("restores an unfinished game after remounting", async () => {
    const user = userEvent.setup();
    const first = renderGame();
    await screen.findByText("FORTRESS");
    await user.keyboard("CXSXXX{Enter}");
    const previousGuesses = await screen.findByRole("region", { name: "Previous guesses" });
    expect(within(previousGuesses).queryByRole("heading")).not.toBeInTheDocument();
    expect(Array.from(within(previousGuesses).getByLabelText("CXSXXX").querySelectorAll(".is-correct"), (cell) => cell.textContent)).toEqual(["C", "S"]);
    expect(previousGuesses).not.toHaveTextContent("★");
    const onboardingDeck = document.querySelector(".bw-onboarding-deck");
    expect(onboardingDeck).toBeInTheDocument();
    expect(previousGuesses.compareDocumentPosition(onboardingDeck as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    first.unmount();

    renderGame();
    await waitFor(() => expect(screen.getByLabelText("CXSXXX")).toBeInTheDocument());
    expect(document.querySelector(".bw-answer-input .bw-letter-row")).toHaveTextContent("C_S___");
    expect(document.querySelector(".bw-onboarding-deck")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "How to Play" })).not.toBeInTheDocument();
  });

  it("rejects a non-word without using a guess and gives negative haptic feedback", async () => {
    const user = userEvent.setup();
    wordValidator.mockReturnValue(false);
    renderGame();

    await user.keyboard("XXXXXX{Enter}");

    const label = await screen.findByRole("alert");
    expect(label).toHaveTextContent("Not a valid word");
    const transition = label.closest(".game-input-message");
    expect(transition).toHaveClass("game-input-message--visible");
    expect(transition?.parentElement).toHaveClass("bw-answer-input");
    expect(screen.queryByRole("region", { name: "Previous guesses" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("0 of 5 guesses used")).toBeInTheDocument();
    expect(navigator.vibrate).toHaveBeenCalledWith([30, 50, 80]);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument(), { timeout: 2500 });
    expect(transition).not.toHaveClass("game-input-message--visible");
    expect(label).toBeInTheDocument();
    expect(label).toHaveTextContent("Not a valid word");
  });

  it("shows returning players the version 5 rules update once and records its dismissal", async () => {
    const user = userEvent.setup();
    localStorage.setItem("backword:web:settings:v1", JSON.stringify({
      schemaVersion: 1,
      mode: "easy",
      hasSeenOnboarding: true,
      lastSeenRulesVersion: 4
    }));
    renderGame();

    expect(await screen.findByText("Correctly placed letters now stay revealed anywhere in the word.")).toBeInTheDocument();
    expect(screen.getByText("Wrong guesses three and four reveal a letter from the end if fewer than three letters are showing.")).toBeInTheDocument();
    expect(createBackwordStorage().loadSettings().lastSeenRulesVersion).toBe(4);
    await user.click(screen.getByRole("button", { name: "Close How to Play" }));

    expect(JSON.parse(localStorage.getItem("backword:web:settings:v1") ?? "{}")).toMatchObject({
      lastSeenRulesVersion: BACKWORD_RULES_VERSION
    });
    await user.click(screen.getByRole("button", { name: "Rules" }));
    expect(screen.queryByText("Rules Updated")).not.toBeInTheDocument();
  });
});
