import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { localDateString } from "../features/backword/date";
import { emptyProgress } from "../features/crossword/engine";
import { createCrosswordStorage } from "../features/crossword/storage";
import { dailyIntervlsOnboardingKey } from "../features/home/dailyIntervlsOnboarding";

const testAuth = vi.hoisted(() => ({
  value: {
    ready: true,
    user: { id: "player-1", email: "player@example.com" } as { id: string; email: string } | null,
    entitlement: { isPro: true, expiresAt: null, provider: "apple" } as { isPro: boolean; expiresAt: string | null; provider?: "apple" | "stripe" } | null,
    entitlementWarning: null as string | null,
    refreshEntitlement: vi.fn().mockResolvedValue(undefined),
  }
}));
const sync = vi.hoisted(() => ({
  fetchCloudProgress: vi.fn(),
  refreshAccountProgress: vi.fn().mockResolvedValue(undefined)
}));

vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => testAuth.value }));
vi.mock("../features/sync/progressSync", () => ({
  midwordCloudRecord: (progress: { date: string; releaseDateScore: number }) => ({ release_date: progress.date, release_score: progress.releaseDateScore, payload: progress }),
  anagramCloudRecord: (progress: { date: string }) => ({ release_date: progress.date, release_score: 0, payload: progress }),
  backwordCloudRecord: (progress: { date: string }) => ({ release_date: progress.date, release_score: 0, payload: progress }),
  crosswordCloudRecord: (progress: unknown) => progress,
  fetchCloudProgress: sync.fetchCloudProgress,
  flushSyncQueue: async () => true,
  refreshAccountProgress: sync.refreshAccountProgress
}));

import { PlayerStatsPage } from "./PlayerStatsPage";

function renderPage() {
  return render(<MemoryRouter initialEntries={["/stats"]}><Routes>
    <Route path="/stats" element={<PlayerStatsPage />} />
    <Route path="/sign-in" element={<p>Sign in</p>} />
    <Route path="/" element={<p>Home</p>} />
  </Routes></MemoryRouter>);
}

describe("PlayerStatsPage", () => {
  beforeEach(() => {
    localStorage.clear();
    sync.fetchCloudProgress.mockClear();
    sync.refreshAccountProgress.mockClear();
    testAuth.value = {
      ready: true,
      user: { id: "player-1", email: "player@example.com" },
      entitlement: { isPro: true, expiresAt: null, provider: "apple" },
      entitlementWarning: null,
      refreshEntitlement: vi.fn().mockResolvedValue(undefined),
    };
    sync.fetchCloudProgress.mockResolvedValue([]);
    sync.refreshAccountProgress.mockReset().mockResolvedValue(undefined);
  });

  it.each([false, true])("opens the permanent guide with the right example total (Pro: %s)", async (isPro) => {
    if (!isPro) testAuth.value.user = null;
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    vi.stubGlobal("matchMedia", matchMedia);
    try {
      localStorage.setItem(dailyIntervlsOnboardingKey, "scoring");
      renderPage();
      const entry = screen.getByRole("button", { name: "Daily Intervls guide" });
      const daily = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
      expect(entry).toHaveClass("player-page__button");
      expect(daily.nextElementSibling).toBe(entry);
      expect(daily.parentElement).toHaveClass("player-stats__column--daily");
      fireEvent.click(entry);
      fireEvent.click(within(screen.getByRole("dialog", { name: "Your Daily Intervls" })).getByRole("button", { name: "OK" }));
      const scoring = screen.getByRole("dialog", { name: "Points and Rating" });
      expect(within(scoring).getByText(isPro ? "360 / 360 pts" : "350 / 350 pts")).toBeInTheDocument();
      fireEvent.click(within(scoring).getByRole("button", { name: "Done" }));
      expect(scoring).not.toBeInTheDocument();
      expect(entry).toHaveFocus();
      expect(localStorage.getItem(dailyIntervlsOnboardingKey)).toBe("scoring");
      if (isPro) await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalled());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(["guest", "signed-in"])("shows today's daily progress above the table for a %s player", async (player) => {
    if (player === "guest") testAuth.value.user = null;
    const scope = player === "guest" ? "" : ":user:player-1";
    const today = localDateString();
    localStorage.setItem(`backword:web:progress:v1${scope}`, JSON.stringify({
      [today]: { schemaVersion: 1, date: today, guesses: ["CASTLE", "CASTLE", "CASTLE"], completedAt: new Date().toISOString(), outcome: "won" }
    }));
    localStorage.setItem(`intervls:deduce:v1:puzzle:${today}`, JSON.stringify({ date: today, answer: "LETTER" }));
    localStorage.setItem(`intervls:deduce:v1:${player === "guest" ? "guest" : "player-1"}:progress:${today}`, JSON.stringify({
      pending: false,
      progress: { schemaVersion: 1, date: today, guesses: ["TELLER", "ROCKET", "LETTER"], updatedAt: new Date().toISOString() }
    }));
    renderPage();

    const card = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
    expect(card).toHaveTextContent("7 / 25 PTS");
    expect(card).toHaveTextContent("2 of 5 games finished");
    const rows = within(card).getAllByRole("listitem");
    expect(rows.map(row => row.querySelector("img")?.alt ?? row.querySelector("strong")?.textContent)).toEqual([
      "DECIFR", "Backword", "QUICK CROSSWORD", "ANAGRAM", "Midword"
    ]);
    expect(rows.map(row => within(row).getByText("/ 5").textContent)).toEqual(["4 / 5", "3 / 5", "0 / 5", "0 / 5", "0 / 5"]);
    expect(within(rows[0]).getByText("Finished, solved, 4 of 5 points")).toHaveClass("sr-only");
    expect(rows[0].querySelector(".daily-marker")).toHaveClass("is-finished");
    expect(rows[0].querySelector(".daily-marker > span")).toHaveStyle({ width: "100%" });
    expect(within(rows[1]).getByText("Finished, solved, 3 of 5 points")).toHaveClass("sr-only");
    expect(within(card).getAllByText("Not started, 0 of 5 points")).toHaveLength(3);
    expect(card.querySelectorAll(".daily-marker.is-notStarted")).toHaveLength(3);
    const summary = screen.getByLabelText("Player summary");
    const breakdown = screen.getByRole("heading", { name: "LAST 14 DAYS" });
    expect(card.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(summary.compareDocumentPosition(breakdown) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    if (player === "signed-in") await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalled());
  });

  it("refreshes the daily card after account progress is restored", async () => {
    const today = localDateString();
    sync.refreshAccountProgress.mockImplementation(async (_userId, game, _records, restore) => {
      if (game === "backword") restore({ payload: { schemaVersion: 1, date: today, guesses: ["CASTLE"], completedAt: new Date().toISOString(), outcome: "won" } });
    });
    renderPage();
    const card = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
    await waitFor(() => expect(card).toHaveTextContent("5 / 25 PTS"));
    expect(card).toHaveTextContent("1 of 5 games finished");
  });

  it("shows a partially filled marker and earned points for a crossword in progress", () => {
    testAuth.value.user = null;
    const date = localDateString();
    createCrosswordStorage().saveProgress({
      ...emptyProgress({ id: "daily-crossword", date, size: 9 }),
      completedClueIds: [1, 2],
      totalClues: 4,
      releaseDateScore: 3
    });
    renderPage();

    const card = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
    const crossword = within(card).getByText("QUICK CROSSWORD").closest("li")!;
    expect(card).toHaveTextContent("3 / 25 PTS");
    expect(card).toHaveTextContent("0 of 5 games finished");
    expect(within(crossword).getByText("/ 5")).toHaveTextContent("3 / 5");
    expect(within(crossword).getByText("In progress, 2 of 4 answers completed, 3 of 5 points")).toHaveClass("sr-only");
    expect(crossword.querySelector(".daily-marker")).toHaveClass("is-inProgress");
    expect(crossword.querySelector(".daily-marker > span")).toHaveStyle({ width: "min(50%, calc(100% - 4px))" });
  });

  it("shows a filled marker for a finished game that earned zero points", () => {
    testAuth.value.user = null;
    const today = localDateString();
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      [today]: { schemaVersion: 1, date: today, guesses: ["CASTLE", "CASTLE", "CASTLE", "CASTLE", "CASTLE"], completedAt: new Date().toISOString(), outcome: "failed" }
    }));
    renderPage();
    const card = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
    const backword = within(card).getByRole("img", { name: "Backword" }).closest("li")!;
    expect(card).toHaveTextContent("1 of 5 games finished");
    expect(within(backword).getByText("/ 5")).toHaveTextContent("0 / 5");
    expect(within(backword).getByText("Finished, without a win, 0 of 5 points")).toHaveClass("sr-only");
    expect(backword.querySelector(".daily-marker.is-finished > span")).toHaveStyle({ width: "100%" });
  });

  it("keeps guest and signed-in daily progress separate", async () => {
    const today = localDateString();
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      [today]: { schemaVersion: 1, date: today, guesses: ["CASTLE"], completedAt: new Date().toISOString(), outcome: "won" }
    }));
    renderPage();
    const card = screen.getByRole("region", { name: "TODAY'S INTERVLS" });
    expect(card).toHaveTextContent("0 / 25 PTS");
    expect(card).toHaveTextContent("0 of 5 games finished");
    await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalled());
  });

  it.each([false, true])("matches iOS breakdown column and score order with Pro access %s", async (isPro) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 20, 12));
    try {
      testAuth.value.entitlement = { isPro, expiresAt: null, provider: "apple" };
      localStorage.setItem("backword:web:anagram:first-release:v1", "2026-10-01");
      const scores: Record<string, number> = {
        daily_crossword: 1, weekly_crossword: 2, backword: 3, midword: 4, anagram: 5
      };
      sync.fetchCloudProgress.mockImplementation(async (game: string) => [
        { release_date: "2026-10-20", release_score: scores[game] }
      ]);
      const { container } = renderPage();

      const headings = container.querySelector(".player-stats__table-heading")!;
      expect(Array.from(headings.children, (cell) => cell.textContent)).toEqual([
        "Date", "Decifr", "Quick", ...(isPro ? ["Weekly"] : []), "Backword", "Midword", "Anagram", "Total"
      ]);
      await waitFor(() => {
        const today = container.querySelector(".player-stats__table-row")!;
        expect(Array.from(today.children).slice(1).map((cell) => cell.textContent)).toEqual(
          isPro ? ["—", "1", "2", "3", "4", "5", "15"] : ["—", "1", "3", "4", "5", "13"]
        );
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["guest", "signed-in"])("shows separate guess and timed scoring guides for a %s player", async (player) => {
    if (player === "guest") testAuth.value.user = null;
    const fetchCallsBeforeRender = sync.fetchCloudProgress.mock.calls.length;
    renderPage();

    const summary = screen.getByLabelText("Player summary");
    const guide = within(summary).getByText("Backword", { selector: "strong" }).parentElement!;
    const rows = [
      ["Win in 1 guess", "5 pts"],
      ["Win in 2 guesses", "4 pts"],
      ["Win in 3 guesses", "3 pts"],
      ["Win in 4 guesses", "2 pts"],
      ["Win in 5 guesses", "1 pt"],
      ["Loss or missed", "0 pts"]
    ];
    for (const [label, points] of rows) {
      const row = within(guide).getByText(label).parentElement!;
      expect(within(row).getByText(points)).toBeInTheDocument();
    }
    const decifrGuide = within(summary).getByText("Decifr", { selector: "strong" }).parentElement!;
    expect(decifrGuide).toBe(guide.parentElement?.firstElementChild);
    expect(within(decifrGuide).getByText("Win in 1 or 2 guesses").parentElement).toHaveTextContent("5 pts");
    expect(within(decifrGuide).getByText("Win in 6 guesses").parentElement).toHaveTextContent("1 pt");
    expect(within(decifrGuide).getByText("Loss or missed").parentElement).toHaveTextContent("0 pts");
    expect(within(summary).getByText("Anagram & Midword")).toBeInTheDocument();
    expect(within(summary).queryByText("Midword")).not.toBeInTheDocument();
    const breakdown = screen.getByRole("heading", { name: "LAST 14 DAYS" }).closest("section")!;
    expect(within(breakdown).getByText("Backword")).toBeInTheDocument();
    expect(within(breakdown).getByText("Midword")).toBeInTheDocument();

    if (player === "signed-in") {
      await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalledTimes(fetchCallsBeforeRender + 5));
    }
  });

  it("shows guests this browser's local stats and permanent scoring details without account controls", () => {
    testAuth.value.user = null;
    sync.fetchCloudProgress.mockClear();
    localStorage.setItem("backword:web:progress:v1", JSON.stringify({
      [localDateString()]: {
        schemaVersion: 1,
        date: localDateString(),
        guesses: ["CASTLE", "CASTLE", "CASTLE"],
        completedAt: new Date().toISOString(),
        outcome: "won"
      }
    }));
    renderPage();

    expect(screen.getByRole("heading", { name: "Stats" })).toBeInTheDocument();
    expect(screen.getByText(/3 \/ \d+ pts/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Account summary")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "HOW SCORING WORKS" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "How scoring works" })).not.toBeInTheDocument();
    const rollingWindow = screen.getByText("Rolling 14-day window");
    const dailyScoring = screen.getByText("Quick & Weekly Crossword");
    expect(rollingWindow.compareDocumentPosition(dailyScoring) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dailyScoring).toBeInTheDocument();
    expect(screen.getByText("− 1 point deducted for every 3 hints used")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Player summary")).getByText("Backword", { selector: "strong" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Account" })).not.toBeInTheDocument();
    expect(sync.fetchCloudProgress).not.toHaveBeenCalled();
  });

  it("shows account-scoped cached stats while the profile refresh is pending", async () => {
    let resolveFetch: (records: []) => void = () => undefined;
    const pendingFetch = new Promise<[]>(resolve => {
      resolveFetch = resolve;
    });
    sync.fetchCloudProgress.mockReturnValue(pendingFetch);
    const fetchCallsBeforeRender = sync.fetchCloudProgress.mock.calls.length;
    localStorage.setItem("backword:web:progress:v1:user:player-1", JSON.stringify({
      [localDateString()]: {
        schemaVersion: 1,
        date: localDateString(),
        guesses: ["CASTLE", "CASTLE", "CASTLE"],
        completedAt: new Date().toISOString(),
        outcome: "won"
      }
    }));
    renderPage();

    expect(screen.getByText(/3 \/ \d+ pts/)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    resolveFetch([]);

    await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalledTimes(fetchCallsBeforeRender + 5));
  });

  it("uses the primary text colour for zero-point scoring rules", () => {
    testAuth.value.user = null;
    renderPage();
    const scoring = screen.getByLabelText("Player summary");
    expect(within(scoring).getAllByText("0 pts")).toHaveLength(4);
    for (const value of within(scoring).getAllByText("0 pts")) expect(value).toHaveClass("is-zero");
    for (const value of within(scoring).getAllByText("5 pts")) expect(value).not.toHaveClass("is-zero");
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.player-stats__rule b\.is-zero\s*\{[^}]*color:\s*var\(--app-text-primary\)/);
  });

  it("reserves room for every Pro table column before placing the profile panels side by side", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    // 320px summary + 28px gap + 634px table + 40px page gutters.
    expect(styles).toMatch(/@media \(min-width: 1022px\)\s*\{\s*\.player-stats__layout\s*\{[^}]*grid-template-columns:\s*minmax\(320px, 1fr\) minmax\(634px, 1\.4fr\)/);
    expect(styles).toMatch(/grid-template-areas:\s*"summary daily" "summary breakdown"/);
    expect(styles).toMatch(/\.player-stats__column--daily\s*\{[^}]*grid-area:\s*daily/);
    expect(styles).not.toMatch(/@media \(min-width: 901px\)\s*\{\s*\.player-stats__layout/);
    expect(styles).toMatch(/\.player-stats__table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    expect(styles).toMatch(/\.player-stats__column\s*\{[^}]*min-width:\s*0/);
  });

  it("keeps account details and actions off signed-in stats", async () => {
    testAuth.value.entitlementWarning = "Pro access could not be checked";
    renderPage();

    expect(screen.getByRole("heading", { name: "Stats" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "LAST 14 DAYS" })).toBeInTheDocument();
    expect(screen.queryByText("player@example.com")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Account summary")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(sync.fetchCloudProgress).toHaveBeenCalledTimes(5));
  });
});
