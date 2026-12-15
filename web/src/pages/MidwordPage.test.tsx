import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { localDateOffset, localDateString } from "../features/backword/date";
import { createMidwordStorage } from "../features/midword/storage";
import { emptyProgress, startProgress, submitGuess, type MidwordPuzzle } from "../features/midword/engine";
import { midwordCloudRecord } from "../features/sync/progressSync";
import { dailyAttemptStorageKey } from "../features/home/dailyChallenge";
import { MidwordPage } from "./MidwordPage";
import { readFileSync } from "node:fs";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(), track: vi.fn(), queue: vi.fn(), refresh: vi.fn(),
  auth: { ready: true, entitlementReady: true, user: null as { id: string } | null,
    entitlement: null as { isPro: boolean } | null }
}));
vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => mocks.auth }));
vi.mock("../features/analytics/AnalyticsProvider", () => ({ useAnalytics: () => ({ track: mocks.track }) }));
vi.mock("../features/midword/repository", () => ({ createMidwordRepository: () => ({ getByDate: mocks.fetch }) }));
vi.mock("../features/sync/progressSync", async () => ({
  ...await vi.importActual<typeof import("../features/sync/progressSync")>("../features/sync/progressSync"),
  queueAndDebounce: mocks.queue, fetchGameProgress: mocks.refresh
}));

function puzzle(date = localDateString()): MidwordPuzzle {
  return { id: `midword-${date}`, date, puzzleNumber: 11, firstWord: "BANK", secondWord: "BOOK", answer: "NOTE", alternatives: [] };
}
function renderGame(path = "/midword", started = true) {
  const date = path.split("/")[2] ?? localDateString();
  const storage = createMidwordStorage(localStorage, { userId: mocks.auth.user?.id });
  if (started) storage.saveProgress(startProgress(storage.loadProgress(date)));

  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route element={<MidwordPage />} path="/midword" />
    <Route element={<MidwordPage />} path="/midword/:date" />
    <Route element={<p>Pro destination</p>} path="/pro" />
    <Route element={<p>Home destination</p>} path="/" />
  </Routes></MemoryRouter>);
}
async function typeGuess(user: ReturnType<typeof userEvent.setup>, word: string) {
  await user.keyboard(word); await user.click(screen.getByRole("button", { name: "Submit" }));
}

describe("Midword browser gameplay", () => {
  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks();
    mocks.auth = { ready: true, entitlementReady: true, user: null, entitlement: null };
    mocks.fetch.mockImplementation(async (date: string) => puzzle(date));
    mocks.refresh.mockReset().mockResolvedValue(null);
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  });
  it("renders the current introduction immediately while loading without moving the header or panel", async () => {
    let resolvePuzzle!: (value: MidwordPuzzle) => void;
    mocks.fetch.mockReturnValue(new Promise<MidwordPuzzle>(resolve => { resolvePuzzle = resolve; }));
    renderGame("/midword", false);
    const introduction = screen.getByRole("region", { name: "Midword introduction" });
    const logo = screen.getByRole("img", { name: "Midword" });
    const masthead = screen.getByRole("banner");
    const title = logo.closest(".midword-title");
    const issue = logo.closest("h1")!.nextElementSibling!;
    const main = screen.getByRole("main");
    const start = within(introduction).getByRole("button", { name: "Start" });
    expect(main).toHaveClass("timed-game-start-layout");
    expect(masthead.nextElementSibling).toBe(title);
    expect(title?.nextElementSibling).toBe(main);
    expect(introduction).toHaveAttribute("aria-busy", "true");
    expect(start).toBeDisabled();
    expect(screen.queryByText(/Loading Midword|Checking Midword access/)).not.toBeInTheDocument();
    await userEvent.setup().click(start);
    expect(createMidwordStorage().loadProgress(localDateString()).startedAt).toBeFalsy();
    await act(async () => resolvePuzzle(puzzle()));
    expect(screen.getByRole("region", { name: "Midword introduction" })).toBe(introduction);
    expect(screen.getByRole("main")).toBe(main);
    expect(logo.closest("h1")!.nextElementSibling).toBe(issue);
    expect(issue).toHaveTextContent("Puzzle #11");
    expect(start).toBeEnabled();
    expect(introduction).toHaveAttribute("aria-busy", "false");
  });
  it("keeps the new shell visible during access checks without fetching or starting a game", async () => {
    mocks.auth.ready = false;
    const view = renderGame("/midword", false);
    expect(screen.getByRole("img", { name: "Midword" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Midword introduction" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.queryByRole("navigation", { name: "Midword actions" })).not.toBeInTheDocument();
    expect(screen.queryByText("Checking Midword access…")).not.toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();
    mocks.auth.ready = true;
    view.rerender(<MemoryRouter><MidwordPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Start" })).toBeEnabled());
  });
  it.each([false, true])("restores cached content on the first render with started=%s while revalidating", async started => {
    const storage = createMidwordStorage();
    storage.cachePuzzle(puzzle());
    let resolvePuzzle!: (value: MidwordPuzzle) => void;
    mocks.fetch.mockReturnValue(new Promise<MidwordPuzzle>(resolve => { resolvePuzzle = resolve; }));
    renderGame("/midword", started);
    expect(screen.getByText("Puzzle #11")).toBeInTheDocument();
    if (started) {
      expect(screen.getByRole("region", { name: "Midword board" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Midword introduction" })).not.toBeInTheDocument();
    } else {
      expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
      await userEvent.setup().click(screen.getByRole("button", { name: "Start" }));
    }
    const startedAt = storage.loadProgress(localDateString()).startedAt;
    await act(async () => resolvePuzzle(puzzle()));
    expect(screen.getByRole("region", { name: "Midword board" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(storage.loadProgress(localDateString()).startedAt).toBe(startedAt);
  });
  it("renders the native prompt arrangement and exact answer length", async () => {
    renderGame();
    const board = await screen.findByRole("region", { name: "Midword board" });
    expect(board.firstElementChild).toHaveTextContent("BANK");
    expect(board.lastElementChild).toHaveTextContent("BOOK");
    expect(within(board).getByRole("group", { name: "Middle word, 0 of 4 letters entered" }).children).toHaveLength(4);
    expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();
  });
  it("offers hints in the header, confirms each reveal, and submits a hinted answer", async () => {
    const user = userEvent.setup();
    renderGame();
    const hint = await screen.findByRole("button", { name: "Hint" });
    const actions = screen.getByRole("navigation", { name: "Midword actions" });
    expect(actions).toContainElement(hint);
    expect(hint).toHaveClass("bw-game-action--hint");
    expect(hint.firstElementChild).toHaveTextContent("💡");
    expect(hint.lastElementChild).toHaveTextContent("Hint");
    await user.click(hint);
    const dialog = screen.getByRole("dialog", { name: "Reveal a letter?" });
    expect(dialog).toHaveClass("game-confirmation-dialog--midword");
    expect(dialog.parentElement).toHaveClass("game-confirmation-backdrop");
    expect(dialog).toHaveTextContent("This adds 30 seconds to your scoring time.");
    const confirm = within(dialog).getByRole("button", { name: "Reveal letter (+30s)" });
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    expect(confirm).toHaveClass("game-confirmation-primary");
    expect(confirm.nextElementSibling).toBe(cancel);
    const close = within(dialog).getByRole("button", { name: "Close" });
    expect(close).toHaveFocus();
    await user.click(close);
    expect(dialog).not.toBeInTheDocument();
    await user.click(hint);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/hint penalty/)).not.toBeInTheDocument();

    for (const seconds of [30, 60]) {
      await user.click(hint);
      await user.click(screen.getByRole("button", { name: "Reveal letter (+30s)" }));
      const penalty = screen.getByText(`+${seconds} sec hint penalty`);
      expect(penalty).toHaveClass("midword-hint-penalty");
      expect(screen.getByRole("timer", { name: "Elapsed time" }).nextElementSibling).toBe(penalty);
    }
    await user.keyboard("{Backspace}");
    expect(screen.getByRole("group", { name: /Locked letters N, O/ })).toHaveTextContent("NO__");
    await typeGuess(user, "TE");
    expect(await screen.findByText("Solved!", { selector: "h2" })).toBeInTheDocument();
    expect(within(actions).queryByRole("button", { name: "Hint" })).not.toBeInTheDocument();
    expect(createMidwordStorage().loadProgress(localDateString())).toMatchObject({
      revealedLetterCount: 2, guesses: ["NOTE"], outcome: "won"
    });
  });
  it("keeps site navigation after the board and controls before and after the first guess", async () => {
    const user = userEvent.setup(); renderGame();
    const board = await screen.findByRole("region", { name: "Midword board" });
    const main = board.closest("main");
    const shell = main?.parentElement;
    const footer = screen.getByRole("navigation", { name: "Footer" }).closest("footer");
    expect(screen.queryByRole("region", { name: "Previous guesses" })).not.toBeInTheDocument();
    expect(shell?.nextElementSibling).toBe(footer);
    expect(shell?.parentElement).toHaveClass("midword-page");
    expect(footer).toContainElement(screen.getByRole("link", { name: "Midword" }));
    await typeGuess(user, "PAGE");
    expect(screen.getByRole("region", { name: "Previous guesses" })).toHaveTextContent("PAGE");
    expect(shell?.nextElementSibling).toBe(footer);
    expect(main).not.toContainElement(screen.getByRole("group", { name: "Midword keyboard" }));
  });
  it("puts the site footer after a viewport of play and keeps long history scrollable", async () => {
    createMidwordStorage().saveProgress(startProgress({ ...emptyProgress(localDateString()),
      guesses: ["PAGE", "READ", "LINE", "BOOK", "WORD", "LINK", "POOL", "LOOP"] }));
    const styles = document.createElement("style");
    styles.textContent = readFileSync("src/styles.css", "utf8") + readFileSync("src/features/midword/midword.css", "utf8");
    document.head.append(styles);
    try {
      renderGame();
      const board = await screen.findByRole("region", { name: "Midword board" });
      const main = board.closest("main")!;
      const shell = main.parentElement!;
      expect(shell.parentElement).toHaveClass("midword-page--game");
      const page = shell.parentElement!;
      const footer = screen.getByRole("navigation", { name: "Footer" }).closest("footer")!;
      expect(getComputedStyle(page).height).toBe("auto");
      expect(getComputedStyle(shell).height).toBe("100dvh");
      expect(getComputedStyle(shell).flexShrink).toBe("0");
      expect(footer.parentElement).toBe(page);
      expect(shell.nextElementSibling).toBe(footer);
      expect(getComputedStyle(footer).flexShrink).toBe("0");
      expect(getComputedStyle(footer).display).not.toBe("none");
      expect(getComputedStyle(main).flexShrink).toBe("1");
      expect(getComputedStyle(main).overflowY).toBe("auto");
      expect(getComputedStyle(main).paddingBottom).toBe("40px");
      const keyboard = screen.getByRole("group", { name: "Midword keyboard" });
      expect(main).not.toContainElement(keyboard);
      expect(shell).toContainElement(keyboard);
      const fade = Array.from(styles.sheet!.cssRules).find(rule =>
        rule instanceof CSSStyleRule && rule.selectorText === ".bw-game-controls--fade::before") as CSSStyleRule;
      expect(fade.style.getPropertyValue("pointer-events")).toBe("none");
      expect(fade.style.getPropertyValue("background")).toContain("linear-gradient");
      expect(fade.style.getPropertyValue("height")).toBe("32px");
      expect(within(screen.getByRole("region", { name: "Previous guesses" })).getAllByRole("listitem")).toHaveLength(8);
    } finally { styles.remove(); }
  });
  it("resumes beyond five guesses with newest-first history", async () => {
    createMidwordStorage().saveProgress(startProgress({ ...emptyProgress(localDateString()), guesses: ["PAGE", "READ", "LINE", "BOOK", "WORD"] }));
    const user = userEvent.setup(); renderGame();
    await screen.findByRole("region", { name: "Midword board" });
    const history = screen.getByRole("region", { name: "Previous guesses" });
    expect(within(history).getAllByRole("listitem")).toHaveLength(5);
    expect(within(history).getAllByRole("group")[0]).toHaveAccessibleName("WORD, incorrect");
    await typeGuess(user, "LINK");
    expect(within(history).getAllByRole("listitem")).toHaveLength(6);
    expect(within(history).getAllByRole("group")[0]).toHaveAccessibleName("LINK, incorrect");
    expect(createMidwordStorage().loadProgress(localDateString()).guesses).toHaveLength(6);
    expect(screen.getByRole("group", { name: "Midword keyboard" })).toBeInTheDocument();
  });
  it("waits for Start, retains the timer on reload, and migrates unfinished legacy games", async () => {
    const date = localDateString();
    createMidwordStorage().saveProgress({ ...emptyProgress(date), guesses: ["PAGE"] });
    const user = userEvent.setup(); const view = renderGame("/midword", false);
    const start = await screen.findByRole("button", { name: "Start" });
    const logo = screen.getByRole("img", { name: "Midword" });
    expect(logo).toHaveAttribute("src", "/brand/midword-logo.png");
    expect(logo.closest("h1")?.nextElementSibling).toBe(screen.getByText("Puzzle #11"));
    expect(logo.closest(".midword-title")?.nextElementSibling).toBe(screen.getByRole("main"));
    expect(screen.getByRole("region", { name: "Midword introduction" })).toContainElement(start);
    expect(start.closest("main")).toHaveClass("timed-game-start-layout");
    expect(screen.queryByRole("region", { name: "Midword board" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Midword actions" })).not.toBeInTheDocument();
    await user.click(start);
    expect(screen.getByRole("main")).not.toHaveClass("timed-game-start-layout");
    expect(screen.getByRole("main").firstElementChild).toContainElement(screen.getByRole("heading", { name: "Midword" }));
    expect(screen.getAllByText("Puzzle #11")).toHaveLength(1);
    const actions = within(screen.getByRole("navigation", { name: "Midword actions" }));
    expect(actions.getByRole("button", { name: "Give up" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Midword stats" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Rules" })).toBeVisible();
    const saved = createMidwordStorage().loadProgress(date);
    expect(saved.startedAt).toBeTruthy();
    expect(saved.guesses).toEqual(["PAGE"]);
    expect(mocks.track.mock.calls.map(args => args[0].name)).toContain("game_started");
    view.unmount(); renderGame("/midword", false);
    expect(await screen.findByRole("timer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Midword stats" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Rules" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(createMidwordStorage().loadProgress(date).startedAt).toBe(saved.startedAt);
  });
  it("stacks the large logo, issue, and timer below the navigation like iOS", async () => {
    const styles = document.createElement("style");
    styles.textContent = ["src/components/GameTimer.css", "src/features/midword/midword.css"]
      .map(path => readFileSync(path, "utf8")).join("\n");
    document.head.append(styles);
    try {
      renderGame();
      const issue = await screen.findByText("Puzzle #11");
      const logo = screen.getByRole("img", { name: "Midword" });
      const masthead = screen.getByRole("banner");
      const title = logo.closest(".midword-title")!;
      const actions = screen.getByRole("navigation", { name: "Midword actions" });
      const timer = screen.getByRole("timer", { name: "Elapsed time" });
      const main = screen.getByRole("main");
      expect(logo).toHaveClass("bw-logo", "bw-logo--large");
      expect(logo.parentElement).toHaveClass("bw-logo-lockup", "bw-logo-lockup--large");
      expect(within(masthead).getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
      expect(masthead).toContainElement(actions);
      expect(masthead.nextElementSibling).toBe(main);
      expect(main).not.toContainElement(masthead);
      expect(title).toHaveClass("game-title-spacing");
      expect(logo.parentElement?.nextElementSibling).toBe(issue);
      expect(main.firstElementChild).toBe(title);
      expect(title.nextElementSibling).toBe(timer);
      expect(getComputedStyle(title).paddingBottom).toBe("0px");
      expect(getComputedStyle(main).paddingTop).toBe("0px");
      expect(timer).toHaveClass("game-timer");
      expect(timer.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(getComputedStyle(timer).justifyContent).toBe("center");
      expect(getComputedStyle(timer.querySelector("strong")!).fontWeight).toBe("700");
      expect(timer).toHaveTextContent(/^\d+:\d{2}$/);
    } finally { styles.remove(); }
  });
  it.each(["active", "completed", "archive"])("scrolls the title and issue with the board for %s games while keeping controls outside", async state => {
    const date = state === "archive" ? localDateOffset(localDateString(), -1) : localDateString();
    if (state === "archive") mocks.auth.entitlement = { isPro: true };
    if (state === "completed") {
      const progress = submitGuess(startProgress(emptyProgress(date)), puzzle(date), "NOTE", () => true).progress;
      createMidwordStorage().saveProgress(progress);
    }
    renderGame(state === "archive" ? `/midword/${date}` : "/midword");
    await screen.findByRole("region", { name: "Midword board" });
    const main = screen.getByRole("main");
    const title = within(main).getByRole("heading", { name: "Midword" }).closest(".midword-title")!;
    expect(main.firstElementChild).toBe(title);
    expect(title).toContainElement(within(main).getByText("Puzzle #11"));
    expect(title.nextElementSibling).toBe(within(main).getByRole("timer"));
    expect(screen.getAllByRole("heading", { name: "Midword" })).toHaveLength(1);
    const shell = within(main.parentElement!);
    const masthead = shell.getByRole("banner");
    const keyboard = shell.getByRole("group", { name: "Midword keyboard" });
    const score = shell.getByLabelText(/of 70 Midword points/);
    expect(main).not.toContainElement(masthead);
    expect(main).not.toContainElement(keyboard);
    expect(main).not.toContainElement(score);
    expect(main.parentElement).toContainElement(keyboard);
    expect(main.parentElement).toContainElement(score);
  });
  it("uses the shared keyboard-width rating bar with a visible zero-score fill and no Today label", async () => {
    renderGame();
    const bar = await screen.findByLabelText("0 of 70 Midword points");
    expect(bar).toHaveClass("bw-game-score", "bw-game-score--keyboard-width");
    expect(bar.firstElementChild).toHaveStyle({ clipPath: "inset(0 99% 0 0)" });
    expect(screen.queryByText(/^Today:/)).not.toBeInTheDocument();
    expect(bar.parentElement).toContainElement(screen.getByRole("group", { name: "Midword keyboard" }));
  });
  it("places a Give up flag in the navigation bar", async () => {
    const user = userEvent.setup(); renderGame();
    const button = await screen.findByRole("button", { name: "Give up" });
    expect(screen.getByRole("navigation", { name: "Midword actions" })).toContainElement(button);
    expect(button.querySelector("svg")).toBeInTheDocument();

    await user.click(button);
    const confirmation = screen.getByRole("dialog", { name: "Give up?" });
    expect(confirmation).toHaveClass("game-confirmation-dialog--midword");
    expect(confirmation).toHaveTextContent("This ends today’s attempt for zero points and reveals the answer. You cannot replay it for a higher score.");
    await user.click(within(confirmation).getByRole("button", { name: "Keep playing" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(createMidwordStorage().loadProgress(localDateString()).completedAt).toBeNull();
    expect(screen.getByRole("navigation", { name: "Midword actions" })).toContainElement(button);
  });
  it("fills the rating bar from earned history without awarding points for today's wrong guesses", async () => {
    const yesterday = localDateOffset(localDateString(), -1);
    createMidwordStorage().saveProgress({ ...emptyProgress(yesterday), guesses: ["PAGE", "WORD", "NOTE"],
      outcome: "won", completedAt: new Date(`${yesterday}T12:00:00`).toISOString(), releaseDateScore: 3 });
    const user = userEvent.setup(); renderGame();
    const bar = await screen.findByLabelText("3 of 70 Midword points");
    expect(bar.firstElementChild).toHaveStyle({ clipPath: `inset(0 ${100 - 3 / 70 * 100}% 0 0)` });
    await typeGuess(user, "PAGE");
    expect(screen.queryByText(/^Today:/)).not.toBeInTheDocument();
    expect(bar).toHaveAttribute("aria-label", "3 of 70 Midword points");
  });
  it("aligns Submit with the keyboard edges using the rating bar's responsive width", async () => {
    const styles = document.createElement("style");
    styles.textContent = readFileSync("src/styles.css", "utf8") + readFileSync("src/features/midword/midword.css", "utf8");
    document.head.append(styles);
    try {
      const user = userEvent.setup(); renderGame();
      const bar = await screen.findByLabelText("0 of 70 Midword points");
      await user.keyboard("WORD");
      const submit = screen.getByRole("button", { name: "Submit" });
      expect(getComputedStyle(submit).width).toBe(getComputedStyle(bar).width);
      expect(getComputedStyle(submit).maxWidth).toBe("none");
      expect(getComputedStyle(submit).marginLeft).toBe("auto");
      expect(getComputedStyle(submit).marginRight).toBe("auto");
      expect(bar.parentElement).toContainElement(submit);
      expect(bar.parentElement).toContainElement(screen.getByRole("group", { name: "Midword keyboard" }));
    } finally { styles.remove(); }
  });
  it("places the rating bar directly above the keyboard or Submit as input is filled and cleared", async () => {
    const user = userEvent.setup(); renderGame();
    const bar = await screen.findByLabelText("0 of 70 Midword points");
    await typeGuess(user, "PAGE");
    const keyboard = screen.getByRole("group", { name: "Midword keyboard" });
    const transition = bar.nextElementSibling;
    expect(transition).toHaveClass("game-submit");
    expect(transition).not.toHaveClass("game-submit--visible");
    expect(transition?.nextElementSibling).toBe(keyboard);
    await user.keyboard("WORD");
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(bar.nextElementSibling).toBe(transition);
    expect(transition).toHaveClass("game-submit--visible");
    expect(transition).toContainElement(submit);
    expect(transition?.nextElementSibling).toBe(keyboard);
    expect(screen.getByRole("region", { name: "Previous guesses" })).toHaveTextContent("PAGE");
    expect(screen.queryByText(/^Today:/)).not.toBeInTheDocument();
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();
    expect(bar.nextElementSibling).toBe(transition);
    expect(transition).not.toHaveClass("game-submit--visible");
    expect(submit).toBeDisabled();
  });
  it("accepts the on-screen keyboard, reveals completion and saves a release-day score", async () => {
    const user = userEvent.setup(); renderGame();
    const keyboard = await screen.findByRole("group", { name: "Midword keyboard" });
    for (const letter of "NOTE") await user.click(within(keyboard).getByRole("button", { name: letter }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    const result = await screen.findByRole("dialog", { name: "Solved!" });
    expect(within(result).getByText("BANKNOTE · NOTEBOOK")).toBeInTheDocument();
    expect(within(result).getByLabelText("Midword completion statistics")).toHaveTextContent("5/5");
    const completionShare = within(result).getByRole("button", { name: "Share result" });
    expect(completionShare.compareDocumentPosition(within(result).getByText("NEXT MIDWORD IN")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(createMidwordStorage().loadProgress(localDateString()).releaseDateScore).toBe(5);
    expect(mocks.track.mock.calls.map((args) => args[0].name)).toEqual(["game_completed"]);
    await user.keyboard("{Escape}");
    expect(within(screen.getByRole("group", { name: "Midword keyboard" })).getByRole("button", { name: "A" })).toBeDisabled();
    const share = screen.getByRole("button", { name: "Share result" });
    const actions = within(screen.getByRole("navigation", { name: "Midword actions" }));
    expect(actions.getByRole("button", { name: "Midword stats" })).toBeVisible();
    expect(actions.getByRole("button", { name: "Rules" })).toBeVisible();
    expect(actions.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    expect(screen.getByRole("main").lastElementChild).toBe(share.closest(".midword-game-actions"));
    const midwordStyles = readFileSync("src/features/midword/midword.css", "utf8");
    const sharedStyles = readFileSync("src/styles.css", "utf8");
    const completionStyles = readFileSync("src/components/GameCompletionControls.css", "utf8");
    expect(midwordStyles).toMatch(/@media \(min-width: 700px\)\s*\{\s*\.midword-game-actions > \.puzzle-result-share--compact\s*\{[^}]*position:\s*fixed;[^}]*top:/);
    expect(completionStyles).toMatch(/\.game-completion-controls \.puzzle-result-share__button\s*\{[^}]*background:\s*var\(--app-control\)/);
    expect(sharedStyles).toMatch(/\.puzzle-result-share__button--compact\s*\{[^}]*box-shadow:\s*none/);
  });
  it("retains invalid and duplicate input without consuming an attempt", async () => {
    const user = userEvent.setup(); renderGame(); await screen.findByRole("region", { name: "Midword board" });
    await typeGuess(user, "ZZZZ");
    const label = screen.getByRole("alert");
    expect(label).toHaveTextContent("Not a valid word");
    expect(screen.getByLabelText("Middle word, 4 of 4 letters entered")).toHaveClass("is-shaking");
    const transition = label.closest(".game-input-message");
    expect(transition).toHaveClass("game-input-message--visible");

    expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(transition).not.toHaveClass("game-input-message--visible");
    expect(label).toHaveTextContent("Not a valid word");
    expect(screen.getByLabelText("Middle word, 3 of 4 letters entered")).not.toHaveClass("is-shaking");
    await user.keyboard("{Backspace}{Backspace}{Backspace}");
    await typeGuess(user, "PAGE");
    expect(screen.getByRole("region", { name: "Previous guesses" })).toHaveTextContent("PAGE");
    expect(screen.getByRole("group", { name: "Middle word, 0 of 4 letters entered" }).children).toHaveLength(4);
    await typeGuess(user, "PAGE");
    expect(screen.getByRole("alert")).toHaveTextContent("Already guessed");
    expect(screen.getByRole("alert")).toBe(label);
    expect(transition).toHaveClass("game-input-message--visible");
    expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    expect(createMidwordStorage().loadProgress(localDateString()).guesses).toEqual(["PAGE"]);
    expect(within(screen.getByRole("region", { name: "Previous guesses" })).getAllByRole("listitem")).toHaveLength(1);
  });
  it("matches Backword's shake and red invalid-word label, hiding it after three seconds without consuming a guess", async () => {
    renderGame(); await screen.findByRole("region", { name: "Midword board" });
    vi.useFakeTimers();
    try {
      for (const key of ["Q", "W", "E", "R", "Enter"]) fireEvent.keyDown(window, { key });
      const input = screen.getByLabelText("Middle word, 4 of 4 letters entered");
      const label = screen.getByRole("alert");
      expect(input).toHaveClass("is-shaking");
      expect(label).toHaveTextContent("Not a valid word");
      expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
      expect(createMidwordStorage().loadProgress(localDateString()).guesses).toEqual([]);
      expect(screen.queryByRole("region", { name: "Previous guesses" })).not.toBeInTheDocument();

      act(() => vi.advanceTimersByTime(500));
      expect(input).not.toHaveClass("is-shaking");
      expect(screen.getByRole("alert")).toBe(label);
      act(() => vi.advanceTimersByTime(2499));
      expect(screen.getByRole("alert")).toBe(label);
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(label.closest(".game-input-message")).not.toHaveClass("game-input-message--visible");
      expect(input).toHaveTextContent("QWER");
      expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();

      const styles = readFileSync("src/styles.css", "utf8");
      expect(styles).toMatch(/\.bw-letter-row\.is-shaking,\s*\.midword-letter-row\.is-shaking\s*\{\s*animation: bw-shake 420ms ease-in-out;/);
      const midwordStyles = readFileSync("src/features/midword/midword.css", "utf8");
      expect(midwordStyles).toMatch(/\.midword-message\s*\{[^}]*color: var\(--bw-error, #ff6b6b\);[^}]*font-weight: 700;/);
      expect(midwordStyles).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.midword-page \*, \.midword-dialog \*\s*\{[^}]*animation: none !important;/);
    } finally {
      vi.useRealTimers();
    }
  });
  it("hides duplicate feedback after three seconds while retaining input and history", async () => {
    createMidwordStorage().saveProgress(startProgress({ ...emptyProgress(localDateString()), guesses: ["PAGE"] }));
    renderGame(); await screen.findByRole("region", { name: "Midword board" });
    vi.useFakeTimers();
    try {
      for (const key of ["P", "A", "G", "E", "Enter"]) fireEvent.keyDown(window, { key });
      expect(screen.getByRole("alert")).toHaveTextContent("Already guessed");
      act(() => vi.advanceTimersByTime(2999));
      expect(screen.getByRole("alert")).toHaveTextContent("Already guessed");
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Middle word, 4 of 4 letters entered")).toHaveTextContent("PAGE");
      expect(within(screen.getByRole("region", { name: "Previous guesses" })).getAllByRole("listitem")).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });
  it("restarts invalid-word feedback timers on repeated submission", async () => {
    renderGame(); await screen.findByRole("region", { name: "Midword board" });
    vi.useFakeTimers();
    try {
      for (const key of ["Z", "Z", "Z", "Z", "Enter"]) fireEvent.keyDown(window, { key });
      act(() => vi.advanceTimersByTime(1000));
      const input = screen.getByLabelText("Middle word, 4 of 4 letters entered");
      expect(input).not.toHaveClass("is-shaking");
      fireEvent.keyDown(window, { key: "Enter" });
      expect(input).toHaveClass("is-shaking");
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByRole("alert")).toHaveTextContent("Not a valid word");
      expect(input).not.toHaveClass("is-shaking");
      act(() => vi.advanceTimersByTime(1999));
      expect(screen.getByRole("alert")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
  it("cancels feedback timers when input is edited or the game is unmounted", async () => {
    const view = renderGame(); await screen.findByRole("region", { name: "Midword board" });
    vi.useFakeTimers();
    try {
      for (const key of ["Z", "Z", "Z", "Z", "Enter"]) fireEvent.keyDown(window, { key });
      expect(vi.getTimerCount()).toBe(2);
      fireEvent.keyDown(window, { key: "Backspace" });
      expect(vi.getTimerCount()).toBe(0);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Middle word, 3 of 4 letters entered")).not.toHaveClass("is-shaking");
      for (const key of ["Z", "Enter"]) fireEvent.keyDown(window, { key });
      expect(vi.getTimerCount()).toBe(2);
      view.unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("allows more than five guesses and restores an explicit give-up result", async () => {
    const user = userEvent.setup(); const view = renderGame(); await screen.findByRole("region", { name: "Midword board" });
    for (const word of ["PAGE", "WORD", "READ", "LINE", "BOOK", "LINK"]) await typeGuess(user, word);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Give up" }));
    await user.click(screen.getByRole("button", { name: "Give up and reveal" }));
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toHaveTextContent("The answer was…");
    await user.keyboard("{Escape}");
    expect(within(screen.getByRole("group", { name: "Midword keyboard" })).getByRole("button", { name: "A" })).toBeDisabled();
    const progress = createMidwordStorage().loadProgress(localDateString());
    expect(progress.outcome).toBe("failed"); expect(progress.releaseDateScore).toBe(0);
    view.unmount(); renderGame();
    expect(await screen.findByRole("dialog", { name: "Gave up" })).toBeInTheDocument();
  });
  it("blocks physical game input while instructions or navigation are open", async () => {
    const user = userEvent.setup(); renderGame(); await screen.findByRole("region", { name: "Midword board" });
    await user.click(screen.getByRole("button", { name: "Rules" }));
    expect(screen.getByRole("dialog", { name: "How to Play" })).toHaveTextContent("unlimited guesses");
    await user.keyboard("NOTE");
    expect(screen.getByLabelText("Middle word, 0 of 4 letters entered")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    await user.keyboard("NOTE");
    expect(screen.getByLabelText("Middle word, 0 of 4 letters entered")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog", { name: "Game navigation" })).getByRole("link", { name: "Midword" })).toHaveAttribute("href", "/midword");
  });
  it("uses cached content offline and supports retry when no cache exists", async () => {
    createMidwordStorage().cachePuzzle(puzzle()); mocks.fetch.mockRejectedValue(new Error("offline"));
    const view = renderGame();
    expect(await screen.findByText("Playing saved game offline")).toBeInTheDocument();
    view.unmount(); localStorage.clear(); renderGame();
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
    mocks.fetch.mockImplementation(async (date: string) => puzzle(date));
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Midword board" })).toBeInTheDocument();
  });
  it("redirects archive visitors before fetching and rejects invalid and future routes", async () => {
    const yesterday = localDateOffset(localDateString(), -1);
    const view = renderGame(`/midword/${yesterday}`);
    expect(screen.getByText("Pro destination")).toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled(); view.unmount();
    const invalid = renderGame("/midword/2026-02-30");
    expect(screen.getByText("Invalid Midword date.")).toBeInTheDocument(); invalid.unmount();
    renderGame(`/midword/${localDateOffset(localDateString(), 1)}`);
    expect(screen.getByText("This Midword has not been released yet.")).toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("allows Pro archive completion without adding rating points", async () => {
    mocks.auth.user = { id: "alice" }; mocks.auth.entitlement = { isPro: true };
    const user = userEvent.setup(); const yesterday = localDateOffset(localDateString(), -1);
    renderGame(`/midword/${yesterday}`); await screen.findByRole("region", { name: "Midword board" });
    await typeGuess(user, "NOTE");
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(createMidwordStorage(localStorage, { userId: "alice" }).loadProgress(yesterday).releaseDateScore).toBe(0);
    expect(mocks.queue).toHaveBeenCalledWith("alice", expect.objectContaining({ game_type: "midword", release_score: 0 }));
  });
  it("refreshes native account progress on focus and presents a remote win", async () => {
    mocks.auth.user = { id: "alice" };
    const native = submitGuess(startProgress(emptyProgress(localDateString())), puzzle(), "NOTE", () => false).progress;
    renderGame(); await screen.findByRole("region", { name: "Midword board" });
    expect(mocks.refresh).toHaveBeenCalledWith("alice", "midword", localDateString(), expect.any(AbortSignal));
    mocks.refresh.mockResolvedValueOnce(midwordCloudRecord(native));
    fireEvent(window, new Event("focus"));
    expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });
  it.each([false, true])("fetches on open while keeping the board usable with draft=%s", async (hasDraft) => {
    mocks.auth.user = { id: "alice" };
    const date = localDateString();
    const storage = createMidwordStorage(localStorage, { userId: "alice" });
    storage.cachePuzzle(puzzle(date));
    const native = submitGuess(startProgress(emptyProgress(date)), puzzle(date), "NOTE", () => false).progress;
    sessionStorage.setItem(dailyAttemptStorageKey, JSON.stringify({ context: `alice:${date}`, game: "midword" }));
    let deliver!: (record: ReturnType<typeof midwordCloudRecord>) => void;
    mocks.refresh.mockReturnValue(new Promise((resolve) => { deliver = resolve; }));
    renderGame();
    expect(screen.getByRole("region", { name: "Midword board" })).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalledOnce();
    if (hasDraft) await userEvent.setup().keyboard("N");

    await act(async () => deliver(midwordCloudRecord(native)));
    if (hasDraft) {
      expect(screen.getByLabelText("Middle word, 1 of 4 letters entered")).toBeInTheDocument();
      expect(screen.queryByRole("dialog", { name: "Solved!" })).not.toBeInTheDocument();
      expect(storage.loadProgress(date).completedAt).toBeNull();
      expect(sessionStorage.getItem(dailyAttemptStorageKey)).not.toBeNull();
    } else {
      expect(await screen.findByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
      expect(storage.loadProgress(date).outcome).toBe("won");
      expect(sessionStorage.getItem(dailyAttemptStorageKey)).toBeNull();
    }
  });
  it("resets displayed progress and typed input when the account changes", async () => {
    mocks.auth.user = { id: "alice" };
    createMidwordStorage(localStorage, { userId: "alice" }).saveProgress(startProgress({ ...emptyProgress(localDateString()), guesses: ["PAGE"] }));
    const view = render(<MemoryRouter><MidwordPage /></MemoryRouter>);
    await screen.findByRole("region", { name: "Midword board" });
    await userEvent.setup().keyboard("NO");
    expect(screen.getByLabelText("Middle word, 2 of 4 letters entered")).toBeInTheDocument();
    mocks.auth.user = { id: "bob" };
    view.rerender(<MemoryRouter><MidwordPage /></MemoryRouter>);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Start" }));
    expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Middle word, 0 of 4 letters entered")).toBeInTheDocument();
    expect(createMidwordStorage(localStorage, { userId: "alice" }).loadProgress(localDateString()).guesses).toEqual(["PAGE"]);
  });
  it("refreshes an undated game at local midnight without carrying typed letters over", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 9, 11, 23, 59, 59));
    try {
      await act(async () => { renderGame(); });
      fireEvent.keyDown(window, { key: "N" });
      expect(screen.getByLabelText("Middle word, 1 of 4 letters entered")).toBeInTheDocument();
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(mocks.fetch).toHaveBeenLastCalledWith("2026-10-12");
      expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
      expect(screen.queryByLabelText(/attempts remaining/)).not.toBeInTheDocument();
    } finally { vi.useRealTimers(); }
  });
});
