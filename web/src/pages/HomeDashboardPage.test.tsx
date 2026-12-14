import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { parse } from "postcss";
import { useLayoutEffect } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { localDateOffset, localDateString, localWeekStartString } from "../features/backword/date";
import { emptyProgress } from "../features/crossword/engine";
import { emptyProgress as emptyBackwordProgress } from "../features/backword/engine";
import { createBackwordStorage } from "../features/backword/storage";
import { emptyProgress as emptyMidwordProgress } from "../features/midword/engine";
import { createMidwordStorage } from "../features/midword/storage";
import { createCrosswordStorage } from "../features/crossword/storage";
import { HomeDashboardPage } from "./HomeDashboardPage";
import { dailyIntervlsOnboardingKey } from "../features/home/dailyIntervlsOnboarding";
import { saveDecifrProgress } from "../features/sixLetter/daily";

const testAuth = vi.hoisted(() => ({
  value: {
    entitlement: null as { isPro: boolean; expiresAt: string | null } | null,
    ready: true,
    user: null as { id: string } | null
  }
}));

const testWordOfTheDay = vi.hoisted(() => ({
  notify: null as ((state: "loading" | "loaded" | "unavailable") => void) | null,
  state: "loaded" as "loading" | "loaded" | "unavailable"
}));

const testIssueNumbers = vi.hoisted(() => ({
  value: { backword: 121, anagram: 1 as number | null, midword: 11, crossword: 122, weeklyCrossword: 23 }
}));

const testDecifr = vi.hoisted(() => ({
  hasPuzzle: false,
  missingStatus: "unavailable" as "loading" | "offline" | "unavailable"
}));

const sync = vi.hoisted(() => ({
  refreshAccountProgress: vi.fn().mockResolvedValue(undefined)
}));

vi.mock("../features/sixLetter/useDecifrDay", () => ({
  useDecifrDay: (_account: string | undefined, date: string) => ({
    puzzle: testDecifr.hasPuzzle ? { date, answer: "LETTER" } : null,
    progress: null,
    status: testDecifr.hasPuzzle ? "ready" : testDecifr.missingStatus
  })
}));
vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => testAuth.value }));
vi.mock("../features/home/useHomeGameIssueNumbers", () => ({ useHomeGameIssueNumbers: () => testIssueNumbers.value }));
vi.mock("../features/sync/progressSync", async () => {
  const actual = await vi.importActual<typeof import("../features/sync/progressSync")>("../features/sync/progressSync");
  return { ...actual, refreshAccountProgress: sync.refreshAccountProgress };
});
vi.mock("../features/wotd/components/WordOfTheDayCard", () => ({
  WordOfTheDayCard: ({
    className = "",
    onLoadStateChange
  }: {
    className?: string;
    onLoadStateChange?: (state: "loading" | "loaded" | "unavailable") => void;
  }) => {
    useLayoutEffect(() => {
      testWordOfTheDay.notify = onLoadStateChange ?? null;
      onLoadStateChange?.(testWordOfTheDay.state);
    }, [onLoadStateChange]);

    return testWordOfTheDay.state === "loaded"
      ? <section aria-label="Word of the Day" className={`wotd-widget ${className}`.trim()} />
      : null;
  }
}));

function CurrentRoute() {
  const location = useLocation();
  return <div aria-label="Current route">{location.pathname + location.search}</div>;
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <HomeDashboardPage />
      <CurrentRoute />
    </MemoryRouter>
  );
}

function saveProgress(progress: Record<string, unknown>) {
  localStorage.setItem("backword:web:progress:v1", JSON.stringify({ [localDateString()]: progress }));
}

describe("web home dashboard", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(dailyIntervlsOnboardingKey, "complete");
    sessionStorage.clear();
    testAuth.value = { entitlement: null, ready: true, user: null };
    testDecifr.hasPuzzle = false;
    testDecifr.missingStatus = "unavailable";
    testWordOfTheDay.notify = null;
    testWordOfTheDay.state = "loaded";
    testIssueNumbers.value = { backword: 121, anagram: 1, midword: 11, crossword: 122, weeklyCrossword: 23 };
    sync.refreshAccountProgress.mockReset();
    sync.refreshAccountProgress.mockResolvedValue(undefined);
  });

  afterEach(() => vi.useRealTimers());

  it("shows Decifr first in the Home grid with its issue number and the current guest streak", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    testDecifr.hasPuzzle = true;
    const yesterday = localDateOffset(localDateString(), -1);
    localStorage.setItem(`intervls:deduce:v1:puzzle:${yesterday}`, JSON.stringify({ date: yesterday, answer: "PLANET" }));
    saveDecifrProgress(undefined, yesterday, ["PLANET"]);
    const { container } = renderDashboard();
    const gamesGrid = container.querySelector(".home-dashboard__games-grid") as HTMLElement;
    const decifr = within(gamesGrid).getByRole("link", { name: "Decifr, issue #6" });
    expect(gamesGrid.firstElementChild).toContainElement(decifr);
    expect(decifr).toHaveAttribute("href", "/decifr");
    expect(within(decifr).getByLabelText("Issue #6")).toHaveTextContent("#6");
    expect(within(decifr).getByLabelText("1-day streak")).toBeInTheDocument();
  });

  it.each([
    { score: 4, guessCount: 3, label: "Solved" },
    { score: 0, guessCount: 6, label: "Unsolved" },
    { score: null, guessCount: 2, label: "In Progress" }
  ])("shows $label on the Decifr card from synced history without opening the game", ({ score, guessCount, label }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    testAuth.value.user = { id: "player" };
    testDecifr.hasPuzzle = true;
    localStorage.setItem("intervls:deduce:v1:player:history", JSON.stringify([
      { date: localDateString(), score, guessCount, updatedAt: Date.now() / 1000 }
    ]));

    renderDashboard();

    const card = screen.getByRole("link", { name: "Decifr, issue #6" });
    const badge = within(card).getByLabelText(`Status: ${label}`);
    expect(badge).toHaveTextContent(label);
    if (score !== null && score > 0) expect(badge.querySelector(".home-status__icon")).toHaveTextContent("✓");
    if (score !== null) expect(card.querySelector(".home-game-card__score")).toHaveTextContent(`${score}/ 5`);
  });

  it("uses a 6px corner radius for the shared Daily Intervls guide card and buttons", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/features/home/dailyIntervlsGuide.css"), "utf8");
    expect(styles).toMatch(/\.daily-intervls-guide__card,\s*\.daily-intervls-guide__actions button\s*\{\s*border-radius:\s*6px;/);
  });

  it("uses body-text size for the guide's example points total", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/features/home/dailyIntervlsGuide.css"), "utf8");
    expect(styles).toMatch(/\.daily-intervls-guide__earned\s*\{[^}]*font-size:\s*1rem;/);
  });

  it("darkens and blurs the screen behind the guide on web and iOS", () => {
    const guideStyles = readFileSync(resolve(process.cwd(), "src/features/home/dailyIntervlsGuide.css"), "utf8");
    const nativeTheme = readFileSync(resolve(process.cwd(), "../Backword/Theme/AppTheme.swift"), "utf8");
    const nativeGuide = readFileSync(resolve(process.cwd(), "../Backword/Views/HomeScreen/DailyIntervlsGuideView.swift"), "utf8");
    const nativeHome = readFileSync(resolve(process.cwd(), "../Backword/Views/HomeScreen/HomeView.swift"), "utf8");
    const nativeProfile = readFileSync(resolve(process.cwd(), "../Backword/Views/RatingDetails/RatingDetailSheet.swift"), "utf8");
    expect(guideStyles).toMatch(/\.daily-intervls-guide::backdrop\s*\{[^}]*background-color:\s*rgb\(0 0 0 \/ 40%\);[^}]*backdrop-filter:\s*blur\(6px\)/);
    expect(nativeTheme).toContain("appModalBackdrop = Color.black.opacity(0.40)");
    expect(nativeGuide).toContain("Color.appModalBackdrop");
    expect(nativeHome).toMatch(/\.blur\(radius: dailyIntervlsGuideMode == nil \? 0 : AppLayout.dailyIntervlsGuideScreenBlurRadius\)\s*\.overlay/);
    expect(nativeProfile).toMatch(/\.blur\(radius: showDailyIntervlsGuide \? AppLayout.dailyIntervlsGuideScreenBlurRadius : 0\)\s*\.overlay/);
  });

  it("resumes first-visit onboarding and completes while daily content is unavailable", () => {
    localStorage.removeItem(dailyIntervlsOnboardingKey);
    testWordOfTheDay.state = "loading";
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      const first = renderDashboard();
      const gameplay = screen.getByRole("dialog", { name: "Your Daily Intervls" });
      expect(within(gameplay).getByRole("heading")).toHaveFocus();
      expect(within(gameplay).getAllByRole("listitem").map(row => row.querySelector("img")?.alt ?? row.querySelector("strong")?.textContent)).toEqual([
        "DECIFR", "Backword", "QUICK CROSSWORD", "ANAGRAM", "Midword"
      ]);
      for (const row of within(gameplay).getAllByRole("listitem")) {
        const score = within(row).getByText("/ 5");
        expect(score).toHaveTextContent("5 / 5");
        expect(within(score).getByText("5").tagName).toBe("B");
        expect(score).toHaveAttribute("aria-hidden", "true");
        expect(within(row).getByText("Up to 5 points")).toBeInTheDocument();
      }
      fireEvent.click(gameplay);
      fireEvent(gameplay, new Event("cancel", { cancelable: true }));
      expect(gameplay).toHaveAttribute("open");
      fireEvent.click(within(gameplay).getByRole("button", { name: "OK" }));
      expect(localStorage.getItem(dailyIntervlsOnboardingKey)).toBe("scoring");
      first.unmount();

      testWordOfTheDay.state = "unavailable";
      const resumed = renderDashboard();
      const scoring = screen.getByRole("dialog", { name: "Points and Rating" });
      expect(within(scoring).getByText("350 / 350 pts")).toBeInTheDocument();
      expect(within(scoring).getByText(/last 14 days/)).toBeInTheDocument();
      fireEvent.click(within(scoring).getByRole("button", { name: "Lets play" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(localStorage.getItem(dailyIntervlsOnboardingKey)).toBe("complete");
      expect(screen.getByRole("link", { name: /view stats/i })).toHaveFocus();
      resumed.unmount();

      renderDashboard();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "View guide" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([null, "returningTipPending"])("shows the full walkthrough to an existing browser (prior stage: %s)", priorStage => {
    if (priorStage) localStorage.setItem(dailyIntervlsOnboardingKey, priorStage);
    else localStorage.removeItem(dailyIntervlsOnboardingKey);
    localStorage.setItem("backword:web:theme:v1", "dark");
    const first = renderDashboard();
    const gameplay = screen.getByRole("dialog", { name: "Your Daily Intervls" });
    expect(within(gameplay).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View guide" })).not.toBeInTheDocument();
    fireEvent.click(within(gameplay).getByRole("button", { name: "OK" }));
    const scoring = screen.getByRole("dialog", { name: "Points and Rating" });
    fireEvent.click(within(scoring).getByRole("button", { name: "Lets play" }));
    expect(localStorage.getItem(dailyIntervlsOnboardingKey)).toBe("complete");
    first.unmount();

    renderDashboard();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View guide" })).not.toBeInTheDocument();
  });

  it("closes the guide immediately when both rating tracks are visible", () => {
    localStorage.setItem(dailyIntervlsOnboardingKey, "scoring");
    const { container } = renderDashboard();
    const scoring = screen.getByRole("dialog", { name: "Points and Rating" });
    const track = scoring.querySelector(".home-profile-rating-link__track")!;
    vi.spyOn(track, "getBoundingClientRect").mockReturnValue(new DOMRect(220, 300, 300, 18));
    vi.spyOn(scoring.querySelector(".daily-intervls-guide__content")!, "getBoundingClientRect").mockReturnValue(new DOMRect(200, 250, 340, 220));
    const homeTrack = container.querySelector(".home-profile-rating-link .home-profile-rating-link__track")!;
    vi.spyOn(homeTrack, "getBoundingClientRect").mockReturnValue(new DOMRect(20, 100, 340, 18));

    fireEvent.click(within(scoring).getByRole("button", { name: "Lets play" }));
    expect(localStorage.getItem(dailyIntervlsOnboardingKey)).toBe("complete");
    expect(scoring).not.toBeInTheDocument();
    expect(container.querySelector(".home-profile-rating-link__track")).toBe(homeTrack);
    expect(screen.getByRole("link", { name: /view stats/i })).toHaveFocus();
  });

  it.each(["http://localhost:5173", "https://www.playbackword.com/"])("omits the retired Home name-change notice at %s", (origin) => {
    vi.stubEnv("DEV", true);
    vi.stubGlobal("location", new URL(origin));
    try {
      testWordOfTheDay.state = "loading";
      renderDashboard();

      expect(screen.getByRole("status")).toHaveTextContent("Loading daily games");
      expect(screen.queryByRole("complementary", { name: /Backword is becoming Intervls/ })).not.toBeInTheDocument();

      testWordOfTheDay.state = "loaded";
      act(() => testWordOfTheDay.notify?.("loaded"));

      expect(screen.getByRole("link", { name: "Quick Crossword, issue #122" })).toBeInTheDocument();
      expect(screen.queryByRole("complementary", { name: /Backword is becoming Intervls/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Sign in to save history" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("previews daily completion repeatedly without changing saved progress or acknowledgement", () => {
    vi.stubEnv("DEV", true);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      localStorage.setItem("intervls:daily-celebrated:v2:guest:" + localDateString(), "existing");
      const before = Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)]);
      renderDashboard();
      const preview = () => {
        fireEvent.click(screen.getByRole("button", { name: "Open game menu" }));
        fireEvent.click(screen.getByRole("button", { name: "Debug" }));
        fireEvent.click(screen.getByRole("button", { name: "Preview Daily Completion" }));
        expect(screen.queryByRole("dialog", { name: "Game navigation" })).not.toBeInTheDocument();
        expect(screen.queryByRole("dialog", { name: "Debug" })).not.toBeInTheDocument();
        const dialog = screen.getByRole("dialog", { name: "Todays Intervls Complete" });
        expect(within(dialog).getByText("DAILY TOTAL").parentElement).toHaveTextContent("14 / 25");
        expect(Array.from(dialog.querySelectorAll(".daily-celebration__score b"), element => element.textContent)).toEqual(["2", "5", "4", "3", "0"]);
        fireEvent.click(within(dialog).getByRole("button", { name: "Back to home" }));
      };
      preview();
      preview();
      expect(screen.getByRole("group", { name: "Today's daily challenge, 0 of 25 points, 0 of 5 games finished" })).toBeInTheDocument();
      expect(Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i)!)] )).toEqual(before);
      expect(sessionStorage.getItem("intervls:daily-attempt")).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it.each(["guest", "free", "pro"])("routes %s players from daily completion to the appropriate archive access screen", (player) => {
    vi.stubEnv("DEV", true);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    testAuth.value.user = player === "guest" ? null : { id: "player" };
    testAuth.value.entitlement = player === "guest" ? null : { isPro: player === "pro", expiresAt: null };
    try {
      renderDashboard();
      fireEvent.click(screen.getByRole("button", { name: "Open game menu" }));
      fireEvent.click(screen.getByRole("button", { name: "Debug" }));
      fireEvent.click(screen.getByRole("button", { name: "Preview Daily Completion" }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Todays Intervls Complete" }))
        .getByRole("button", { name: "Explore the archive" }));
      expect(screen.getByLabelText("Current route")).toHaveTextContent(player === "pro" ? "/archive" : "/pro?return_to=%2Farchive");
      expect(screen.queryByRole("dialog", { name: "Todays Intervls Complete" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("does not expose the completion preview in production", () => {
    vi.stubEnv("DEV", false);
    try {
      renderDashboard();
      fireEvent.click(screen.getByRole("button", { name: "Open game menu" }));
      expect(screen.queryByRole("button", { name: "Debug" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each([false, true])("hides zero streaks on every game card (Pro: %s)", (isPro) => {
    testAuth.value.entitlement = isPro ? { isPro: true, expiresAt: null } : null;
    const { container } = renderDashboard();
    for (const selector of [".home-game-card--backword", ".home-game-card--crossword", ".home-game-card--anagram", ".home-game-card--midword", ".weekly-card"]) {
      const card = container.querySelector(selector)!;
      const streak = card.querySelector(".home-game-card__badges > .home-game-card__streak");
      expect(streak).toBeNull();
      expect(card.querySelector("[class$='__identity'] .home-game-card__streak")).toBeNull();
      expect(card.querySelector("[class$='__details'] .home-game-card__streak")).toBeNull();
    }
  });

  it("uses saved release-day results for Backword and Midword Home streaks", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 12, 12));
    const today = localDateString();
    const backwordStorage = createBackwordStorage();
    const midwordStorage = createMidwordStorage();
    for (const offset of [-1, 0]) {
      const date = localDateOffset(today, offset);
      const completedAt = new Date(`${date}T12:00:00`).toISOString();
      backwordStorage.saveProgress({ ...emptyBackwordProgress(date), guesses: ["CASTLE"], outcome: "won", completedAt });
    }
    midwordStorage.saveProgress({ ...emptyMidwordProgress(today), guesses: ["NOTE"], outcome: "won", completedAt: new Date().toISOString(), releaseDateScore: 5 });
    // An archive win completed today must not extend the Home streak.
    const archiveDate = localDateOffset(today, -1);
    midwordStorage.saveProgress({ ...emptyMidwordProgress(archiveDate), guesses: ["NOTE"], outcome: "won", completedAt: new Date().toISOString(), releaseDateScore: 0 });
    const { container } = renderDashboard();
    expect(container.querySelector(".home-game-card--backword .home-game-card__badges > .home-game-card__streak")).toHaveTextContent("2");
    expect(container.querySelector(".home-game-card--midword .home-game-card__badges > .home-game-card__streak")).toHaveTextContent("1");
  });

  it("syncs every account game after sign-in and refreshes the home cards", async () => {
    const today = localDateString();
    sync.refreshAccountProgress.mockImplementation(async (_userId, gameType, _records, applyWinner) => {
      if (gameType !== "backword") return;
      applyWinner({
        game_type: "backword",
        content_key: today,
        release_date: today,
        schema_version: 1,
        status: "solved",
        progress_rank: 2,
        release_score: 4,
        client_updated_at: new Date().toISOString(),
        payload: {
          schemaVersion: 1,
          date: today,
          guesses: ["CASTLE", "CASTLE"],
          completedAt: new Date().toISOString(),
          outcome: "won"
        }
      });
    });
    const view = renderDashboard();

    expect(sync.refreshAccountProgress).not.toHaveBeenCalled();
    testAuth.value.user = { id: "player-1" };
    view.rerender(<MemoryRouter><HomeDashboardPage /></MemoryRouter>);

    await waitFor(() => expect(sync.refreshAccountProgress).toHaveBeenCalledTimes(5));
    expect(sync.refreshAccountProgress.mock.calls.map((call) => [call[0], call[1]])).toEqual([
      ["player-1", "backword"],
      ["player-1", "anagram"],
      ["player-1", "midword"],
      ["player-1", "daily_crossword"],
      ["player-1", "weekly_crossword"]
    ]);
    expect(await screen.findByLabelText("Status: 2 guesses")).toBeInTheDocument();
    const backwordCard = screen.getAllByRole("link").find((link) => link.getAttribute("href") === "/backword")!;
    expect(backwordCard.querySelector(".home-game-card__badges > .home-game-card__streak")).toHaveTextContent("1");
  });

  it("animates the rating bar as a sync indicator until Home progress is refreshed", async () => {
    let finishSync: (() => void) | undefined;
    const pendingSync = new Promise<void>((resolve) => { finishSync = resolve; });
    sync.refreshAccountProgress.mockReturnValue(pendingSync);
    testAuth.value.user = { id: "player-1" };

    renderDashboard();

    const syncingRating = screen.getByRole("link", { name: "Syncing player progress. View stats" });
    expect(syncingRating).toHaveClass("is-syncing");
    expect(syncingRating.querySelector(".home-profile-rating-link__label")).toHaveTextContent("SYNCING");
    expect(syncingRating.querySelector(".home-profile-rating-link__marker")).not.toBeInTheDocument();

    await act(async () => finishSync?.());

    const rating = await screen.findByRole("link", { name: "Overall rating: Novice. View stats" });
    expect(rating).not.toHaveClass("is-syncing");
    expect(rating.querySelector(".home-profile-rating-link__label")).toHaveTextContent("NOVICE");
    expect(rating.querySelector(".home-profile-rating-link__marker")).toBeInTheDocument();
  });

  it("reuses a recent account sync when the same signed-in session returns Home", async () => {
    const sessionUser = { id: "player-1", last_sign_in_at: "2026-09-27T20:00:00Z" };
    testAuth.value.user = sessionUser;
    const firstVisit = renderDashboard();

    await screen.findByRole("link", { name: "Overall rating: Novice. View stats" });
    expect(sync.refreshAccountProgress).toHaveBeenCalledTimes(5);
    expect(Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)))
      .toContain("backword:web:home-sync:v1:player-1:2026-09-27T20:00:00Z");
    firstVisit.unmount();

    testAuth.value.user = { ...sessionUser };
    renderDashboard();

    expect(screen.getByRole("link", { name: "Overall rating: Novice. View stats" })).not.toHaveClass("is-syncing");
    expect(sync.refreshAccountProgress).toHaveBeenCalledTimes(5);
  });

  it("reserves six game slots, Archive, and Word of the Day while content loads", () => {
    testWordOfTheDay.state = "loading";
    const { container } = renderDashboard();

    expect(screen.getByRole("status")).toHaveTextContent("Loading daily games");
    expect(container.querySelectorAll(".home-dashboard-loading-card")).toHaveLength(8);
    const gridSkeletons = container.querySelectorAll(".home-dashboard__games-grid > .home-dashboard-loading-card");
    expect(gridSkeletons).toHaveLength(7);
    expect(Array.from(gridSkeletons).map((card) => card.className.split(" ")[1])).toEqual([
      "home-dashboard-loading-card--decifr", "home-dashboard-loading-card--backword", "home-dashboard-loading-card--crossword", "home-dashboard-loading-card--archive",
      "home-dashboard-loading-card--midword", "home-dashboard-loading-card--anagram", "home-dashboard-loading-card--weekly"
    ]);
    expect(screen.queryByRole("link", { name: "Quick Crossword" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pro Crossword/i })).not.toBeInTheDocument();

    testWordOfTheDay.state = "loaded";
    act(() => testWordOfTheDay.notify?.("loaded"));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container.querySelectorAll(".home-dashboard-loading-card")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Quick Crossword, issue #122" })).toBeInTheDocument();
  });

  it("keeps the skeleton visible until account startup has completed", () => {
    testAuth.value.ready = false;
    const view = renderDashboard();

    expect(view.container.querySelectorAll(".home-dashboard-loading-card")).toHaveLength(8);

    testAuth.value.ready = true;
    view.rerender(
      <MemoryRouter>
        <HomeDashboardPage />
      <CurrentRoute />
      </MemoryRouter>
    );

    expect(view.container.querySelectorAll(".home-dashboard-loading-card")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Quick Crossword, issue #122" })).toBeInTheDocument();
  });

  it("shows an informational Word of the Day error card when the row is unavailable", () => {
    testWordOfTheDay.state = "unavailable";
    renderDashboard();

    expect(screen.getByLabelText("Word of the Day unavailable")).toHaveTextContent("Unavailable today");
    expect(screen.getByRole("link", { name: "Quick Crossword, issue #122" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /^Pro Crossword/i }).find((link) => link.getAttribute("href") === "/pro?return_to=%2Fweekly-crossword"))
      .toBeDefined();
  });

  it.each([
    [false, "Sign in", "/sign-in"],
    [true, "Your Account", "/player-profile"]
  ])("shows the correct Home account link when signed in is %s", (isSignedIn, label, destination) => {
    if (isSignedIn) testAuth.value.user = { id: "player-1" };
    const { container } = renderDashboard();
    const header = container.querySelector<HTMLElement>(".home-dashboard__header")!;
    const accountLink = within(header).getByRole("link", { name: label });

    expect(accountLink.parentElement).toHaveClass("home-dashboard__actions");
    expect(accountLink).toHaveAttribute("href", destination);
    expect(accountLink).toHaveTextContent(label);
  });

  it("renders the daily cards and playable Backword link", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 12, 12));
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();

    expect(screen.queryByRole("heading", { name: "Daily Games" })).not.toBeInTheDocument();
    expect(container.querySelector(".home-dashboard__heading")).not.toBeInTheDocument();
    const profileRating = screen.getByRole("link", { name: "Overall rating: Novice. View stats" });
    expect(screen.queryByLabelText("Download Intervls on the App Store")).not.toBeInTheDocument();
    expect(profileRating).toHaveAttribute("href", "/stats");
    expect(profileRating.querySelector(".home-profile-rating-link__marker")).toBeInTheDocument();
    expect(profileRating.querySelector(".home-profile-rating-link__label")).toHaveTextContent("NOVICE");
    const backwordLink = screen.getAllByRole("link").find((link) => link.getAttribute("href") === "/backword");
    expect(backwordLink).toBeDefined();
    const crosswordCard = screen.getByRole("link", { name: "Quick Crossword, issue #122" });
    expect(crosswordCard).toHaveAttribute("href", "/crossword");
    expect(crosswordCard.querySelector(".home-game-card__details > .home-crossword-card__result")).toHaveTextContent("9×9");
    const gamesGrid = crosswordCard.closest(".home-dashboard__games-grid");
    expect(gamesGrid).not.toBeNull();
    expect(gamesGrid?.querySelectorAll(":scope > .home-dashboard__game")).toHaveLength(7);
    expect(Array.from(gamesGrid?.querySelectorAll(":scope > .home-dashboard__game") ?? []).map((game) =>
      game.querySelector("a")?.getAttribute("aria-label")
    )).toEqual([
      "Decifr, issue #6",
      "Backword, issue #121",
      "Quick Crossword, issue #122",
      "Archive",
      "Midword, issue #11",
      "Anagram, issue #1",
      "Pro Crossword, issue #23"
    ]);
    expect(screen.getByLabelText("Issue #121")).toHaveClass("home-game-card__issue");
    expect(screen.getByLabelText("Issue #122")).toHaveClass("home-game-card__issue");
    expect(screen.getByLabelText("Issue #23")).toHaveClass("weekly-card__issue");
    expect(screen.getAllByLabelText("Status: New")).toHaveLength(5);
    const anagramCard = screen.getByRole("link", { name: "Anagram, issue #1" });
    expect(anagramCard).toHaveAttribute("href", "/anagram");
    expect(within(anagramCard).getByLabelText("Status: New").querySelector(".home-status__icon"))
      .toBeEmptyDOMElement();
    expect(screen.getByRole("link", { name: "Midword, issue #11" })).toHaveAttribute("href", "/midword");
    expect(within(gamesGrid as HTMLElement).getByRole("link", { name: "Archive" })).toHaveAttribute("href", "/pro?return_to=%2Farchive");
    expect(container.querySelectorAll(".home-game-card--archive")).toHaveLength(1);
    expect(container.querySelectorAll(".home-archive-link")).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /^(Backword|Anagram|Midword|Quick Crossword|Pro Crossword) Archive$/ })).not.toBeInTheDocument();
    expect(screen.getByText("13×13")).toBeInTheDocument();
    expect(screen.queryByText("♛")).not.toBeInTheDocument();
  });

  it("uses 6px outer corners for Home cards and their placeholders at every width", () => {
    const styles = parse(["src/styles.css", "src/features/midword/midword.css"]
      .map((path) => readFileSync(path, "utf8")).join("\n"));
    const cardSelectors = [
      ".home-game-card", ".weekly-card", ".home-dashboard-loading-card",
      ".wotd-card", ".wotd-detail", ".wotd-unavailable-card"
    ];
    for (const selector of cardSelectors) {
      const radii: string[] = [];
      styles.walkRules((rule) => {
        if (!rule.selectors.includes(selector)) return;
        rule.walkDecls("border-radius", ({ value }) => { radii.push(value); });
      });
      expect(radii, selector).toEqual(["6px"]);
    }
    styles.walkRules(/^\.(home-game-card|home-dashboard-loading-card)--[\w-]+$/, (rule) => {
      rule.walkDecls("border-radius", ({ value }) => { expect(value, rule.selector).toBe("6px"); });
    });
  });

  it("keeps the game order and full-width Archive in the three-column grid above 540px", () => {
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();
    const layout = container.querySelector(".home-dashboard__daily-layout");
    const gamesGrid = layout?.querySelector(":scope > .home-dashboard__games-grid");
    const wordOfTheDay = layout?.querySelector(":scope > .wotd-widget");
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(layout?.children[0]).toBe(wordOfTheDay);
    expect(layout?.children[1]).toBe(gamesGrid);
    const desktopStyles = styles.split("@media (width > 540px) {")[1].split("\n}")[0];
    expect(desktopStyles).toContain(".home-dashboard__games-grid { order: -1; }");
    for (const [index, variant] of ["decifr", "backword", "midword", "anagram", "crossword", "weekly", "archive"].entries()) {
      expect(desktopStyles).toContain(`.home-dashboard__game--${variant},\n  .home-dashboard-loading-card--${variant} { order: ${index - 1};`);
      expect(gamesGrid?.querySelector(`.home-dashboard__game--${variant}`)).toBeInTheDocument();
    }
    const threeColumnStyles = styles.split("@media (540px < width < 1136px) {")[1].split("\n}")[0];
    expect(threeColumnStyles).toMatch(/\.home-dashboard__game--archive,\s*\.home-dashboard-loading-card--archive\s*\{\s*grid-column: 1 \/ -1;/);
    expect(gamesGrid?.querySelectorAll(":scope > .home-dashboard__game")).toHaveLength(7);
    expect(styles).toMatch(/\.home-dashboard__games-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);[^}]*grid-template-rows:\s*repeat\(2, minmax\(var\(--home-game-row-height, 144px\), 1fr\)\) auto;[^}]*align-items:\s*stretch;/);
    expect(styles).toMatch(/\.home-dashboard__game\s*\{[^}]*display:\s*grid;[^}]*min-width:\s*0;/);
    for (const wrapper of gamesGrid?.children ?? []) expect(wrapper.children).toHaveLength(1);
    expect(styles).not.toContain(".home-archive-link");
    expect(styles).toContain("@media (540px < width <= 1200px) {");
    expect(styles).not.toContain(".home-dashboard__games-grid { grid-template-columns: repeat(2,");
    expect(styles).not.toMatch(/\.home-dashboard-loading-card--weekly\s*\{[^}]*[;{]\s*height:/);
  });

  it("shows decorative game previews on mobile and desktop", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const previewDisplayRules: Array<[string | undefined, string]> = [];
    styles.walkRules(".home-game-preview", (rule) => {
      const media = rule.parent?.type === "atrule" ? rule.parent.params : undefined;
      rule.walkDecls("display", ({ value }) => {
        previewDisplayRules.push([media, value]);
      });
    });

    expect(previewDisplayRules).toEqual([[undefined, "grid"]]);
    const detailedLayout = styles.nodes.find((node) => node.type === "atrule" && node.params === "(width > 540px)");
    expect(detailedLayout?.toString()).toContain("--home-game-row-height: 276px;");
    expect(styles.toString()).toContain('grid-template-areas: "identity identity" "preview preview" "details details";');
  });

  it("keeps every title above the preview with streaks grouped in the footer", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const titleSelector = ".home-game-card__heading > :is(.home-game-card--crossword .home-game-card__title, .weekly-card__title)";
    const titleRule = styles.nodes.find(node => node.type === "rule" && node.selector === titleSelector);
    expect(titleRule?.toString()).toContain("overflow-wrap: normal;");
    expect(styles.toString()).not.toContain("grid-area: identity;\n    align-self: end;");
    expect(styles.toString()).toContain('grid-template-areas: "identity identity" "preview preview" "details details";');
  });

  it("moves the crosswords and Archive below full-width WOTD when expanded on wide desktops", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8");
    const wideStyles = styles.split("@media (min-width: 1136px) {")[1];

    expect(wideStyles).toContain(".home-dashboard__content { width: min(100% - 48px, 1120px); }");
    expect(wideStyles).toContain("--home-game-row-height: 304px;");
    expect(wideStyles).toContain("--home-game-row: minmax(var(--home-game-row-height), 1fr);");
    expect(wideStyles).toContain("grid-template-rows: repeat(2, var(--home-game-row)) auto;");
    expect(wideStyles).toContain("grid-template-rows: var(--home-game-row) auto var(--home-game-row);");
    expect(wideStyles).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(wideStyles).toMatch(/grid-template-areas:\s*"\. \. \. \."\s*"quick word word weekly"\s*"archive archive archive archive";/);
    expect(wideStyles).toMatch(/\.home-dashboard__daily-layout:has\(> \.wotd-widget--wide-expanded\)\s*\{[^}]*grid-template-areas:\s*"\. \. \. \."\s*"word word word word"\s*"quick archive archive weekly";/);
    expect(wideStyles).toMatch(/\.home-dashboard__games-grid\s*\{\s*display: contents;/);
    expect(wideStyles).toMatch(/\.wotd-widget, \.wotd-unavailable-card, \.home-dashboard-loading-card--word-of-the-day\)\s*\{\s*grid-area: word;/);
    expect(wideStyles).toMatch(/\.wotd-detail\s*\{\s*position: relative;/);
    expect(wideStyles).toMatch(/\.wotd-detail__toggle\s*\{\s*position: absolute;\s*inset: 0;/);
    for (const [variant, area] of [["crossword", "quick"], ["archive", "archive"], ["weekly", "weekly"]]) {
      expect(wideStyles).toMatch(new RegExp(
        `> :is\\(\\.home-dashboard__game--${variant}, \\.home-dashboard-loading-card--${variant}\\)\\s*\\{\\s*grid-area: ${area};`
      ));
    }
    const motionStyles = styles.split("@media (min-width: 1136px) and (prefers-reduced-motion: no-preference) {")[1];
    for (const card of ["home-word-of-the-day", "home-quick-crossword", "home-pro-crossword", "home-archive"]) {
      expect(motionStyles).toContain(`view-transition-name: ${card};`);
      expect(motionStyles).toContain(`::view-transition-group(${card})`);
    }
  });

  it("uses the existing card backgrounds and confines the dark surface to the preview", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const playableCardSelector = ".home-dashboard__games-grid :is(.home-game-card, .weekly-card):not(.home-game-card--archive)";
    const cardLayout = styles.nodes.find(node => node.type === "rule" && node.selector === playableCardSelector);

    expect(cardLayout).toBeDefined();
    expect(cardLayout?.toString()).not.toMatch(/\b(?:background(?:-color|-image)?|border)\s*:/);
    expect(styles.toString()).toMatch(/\.home-game-preview\s*\{[^}]*--preview-surface:\s*color-mix\(in srgb, var\(--preview-tint\) 8%, black\);[^}]*background:\s*var\(--preview-surface\);/);
  });

  it("uses a greyscale palette for both crossword previews", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const crosswordPreviews = ":is(.home-game-preview--crossword, .home-game-preview--weekly)";
    const palette = new Map<string, string>();
    styles.walkRules(crosswordPreviews, (rule) => {
      rule.walkDecls(({ prop, value }) => { palette.set(prop, value); });
    });

    expect(palette.get("--preview-tint")).toBe("#6b6b6b");
    expect(palette.get("--preview-ink")).toBe("#eee");
    styles.walkDecls(/^(?:background|border)$/, (declaration) => {
      if (declaration.parent?.type === "rule" && declaration.parent.selector.startsWith(".home-game-preview__cell")) {
        expect(declaration.value).toContain("var(--preview-tint)");
      }
    });
  });

  it("reuses the original logos and desktop title typography alongside the previews", () => {
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();

    for (const [game, logo] of [["Backword", "backword-logo.png"], ["Midword", "midword-logo-light.png"]]) {
      const card = screen.getByRole("link", { name: new RegExp(`^${game}, issue #`) });
      const image = within(card).getByRole("img", { name: game });
      expect(image).toHaveAttribute("src", `/brand/${logo}`);
      expect(image.parentElement?.parentElement?.nextElementSibling).toHaveClass("home-game-preview");
    }

    for (const [selector, title] of [
      [".home-game-card--decifr .home-game-card__title", "Decifr"],
      [".anagram-home-card__identity strong", "ANAGRAM"],
      [".home-game-card--crossword .home-game-card__title", "Quick Crossword"],
      [".weekly-card__title", "PRO CROSSWORD"],
      [".home-archive-card__title .home-game-card__title", "Archive"]
    ]) {
      expect(container.querySelector(selector)).toHaveTextContent(title);
    }

    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    styles.walkRules(/img|__logo|__identity|__title/, rule => {
      if (rule.parent?.type === "atrule" && (rule.parent.params.startsWith("(max-width:") || rule.parent.params === "(540px < width <= 680px)")) return;
      rule.walkDecls(/^(?:display|font(?:-.+)?|letter-spacing|text-transform)$/, declaration => {
        expect.fail(`Desktop branding override: ${rule.selector} { ${declaration} }`);
      });
    });
  });

  it("uses matching 22px Decifr and Anagram Home card text titles across breakpoints", () => {
    const selectors = [".home-game-card__title", ".weekly-card__title", ".anagram-home-card__identity strong"];
    const titleSizes: { selectors: string[]; size: string }[] = [];
    for (const stylesheet of ["src/styles.css", "src/features/sixLetter/sixLetter.css", "src/features/home/homeDesktopGrid.css"]) {
      const styles = parse(readFileSync(resolve(process.cwd(), stylesheet), "utf8"));
      styles.walkRules(rule => {
        if (!selectors.some(selector => rule.selector.includes(selector))) return;
        rule.walkDecls("font-size", declaration => {
          expect(rule.parent?.type).toBe("root");
          titleSizes.push({ selectors: rule.selectors, size: declaration.value });
        });
      });
    }
    expect(titleSizes).toEqual([
      { selectors, size: "16px" },
      { selectors: [".home-game-card--decifr .home-game-card__title", ".anagram-home-card__identity strong"], size: "22px" }
    ]);
  });

  it.each([false, true])("matches the iOS Decifr Home title ink and tracking (puzzle available: %s)", available => {
    testDecifr.hasPuzzle = available;
    const { container } = renderDashboard();
    expect(container.querySelector(".home-game-card--decifr .home-game-card__title")).toHaveTextContent("Decifr");

    const nativeCard = readFileSync(resolve(process.cwd(), "../Backword/Views/HomeScreen/DecifrHomeCard.swift"), "utf8");
    const nativeTheme = readFileSync(resolve(process.cwd(), "../Backword/Theme/AppTheme.swift"), "utf8");
    const tracking = nativeCard.match(/\.tracking\((\d+)\)/)![1];
    expect(nativeCard).toContain(".foregroundStyle(Color.decifrOnRightPlace)");
    const nativeInk = nativeTheme.match(/static let decifrOnRightPlace = Color\(red: (\d+) \/ 255, green: (\d+) \/ 255, blue: (\d+) \/ 255\)/)!;
    const hex = "#" + nativeInk.slice(1).map(channel => Number(channel).toString(16).padStart(2, "0")).join("");
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/sixLetter/sixLetter.css"), "utf8"));
    const title = new Map<string, string>();
    styles.walkRules(".home-game-card--decifr .home-game-card__title", rule => {
      expect(rule.parent?.type).toBe("root");
      rule.walkDecls(({ prop, value }) => { title.set(prop, value); });
    });
    expect(title.get("letter-spacing")).toBe(`${tracking}px`);
    expect(title.get("color")).toBe("var(--home-solved-foreground)");
    styles.walkRules(".home-game-card--decifr", rule => {
      const ink = rule.nodes.find(node => node.type === "decl" && node.prop === "--home-solved-foreground");
      expect(ink?.type === "decl" && ink.value).toBe(hex);
    });
  });

  it("renders six decorative previews without revealing the current Decifr answer", () => {
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();
    const previews = container.querySelectorAll(".home-game-preview");

    expect(previews).toHaveLength(6);
    for (const preview of previews) {
      expect(preview).toHaveAttribute("aria-hidden", "true");
    }
    expect(container.querySelector(".home-game-preview--decifr")).not.toHaveTextContent("LETTER");
  });

  it.each([
    { game: "crossword", size: 5, starts: [0, 1, 3, 5, 7, 10, 14, 16, 20, 23] },
    { game: "weekly", size: 7, starts: [0, 1, 3, 4, 7, 9, 13, 15, 19, 23, 25, 28, 31, 33, 37, 41, 43, 47] }
  ])("numbers only the Across and Down starts in the $game preview", ({ game, size, starts }) => {
    const { container } = renderDashboard();
    const cells = [...container.querySelectorAll(`.home-game-preview--${game} .home-game-preview__cell`)];

    expect(cells).toHaveLength(size * size);
    const numberedCells = cells.flatMap((cell, index) => {
      const number = cell.querySelector(".home-game-preview__clue-number");
      return number ? [{ index, number: number.textContent }] : [];
    });
    expect(numberedCells).toEqual(starts.map((index, offset) => ({ index, number: String(offset + 1) })));
  });

  it("uses smaller clue numbers with no extra corner inset in the Pro Crossword preview", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const clueNumberStyles = new Map<string, string>();
    styles.walkRules(".home-game-preview--weekly .home-game-preview__clue-number", (rule) => {
      rule.walkDecls(({ prop, value }) => { clueNumberStyles.set(prop, value); });
    });

    expect(clueNumberStyles.get("font-size")).toBe("6px");
    expect(clueNumberStyles.get("inset-block-start")).toBe("0");
    expect(clueNumberStyles.get("inset-inline-start")).toBe("0");
  });

  it("shows the sample Backword clue and five guess capsules above six letter cells", () => {
    const { container } = renderDashboard();
    const preview = container.querySelector<HTMLElement>(".home-game-preview--backword")!;
    const clue = within(preview).getByText("PACKAGE");
    const counter = clue.nextElementSibling!;
    const row = counter.nextElementSibling!;

    expect(clue).toHaveTextContent("Clue: PACKAGE");
    expect(counter).toHaveClass("bw-guess-counter");
    expect(counter.childElementCount).toBe(5);
    expect(counter.firstElementChild).toHaveClass("is-used");
    expect(counter.querySelectorAll(".is-used")).toHaveLength(1);
    expect(row).toHaveClass("bw-letter-row");
    expect([...row.querySelectorAll(".bw-letter-cell")].map((cell) => cell.textContent)).toEqual([..."BUNDLE"]);
    expect([...row.querySelectorAll(".is-correct")].map((cell) => cell.textContent)).toEqual(["B", "N"]);
  });

  it("keeps the centred Backword preview column within the panel width", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const layout = new Map<string, string>();
    styles.walkRules(".backword-home-preview__content", (rule) => {
      rule.walkDecls(({ prop, value }) => { layout.set(prop, value); });
    });

    expect(layout.get("grid-template-columns")).toBe("minmax(0, 1fr)");
    expect(layout.get("justify-items")).toBe("center");
  });

  it("matches the Backword preview tiles to the shared corners and keeps the capsules squarer", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const radii = new Map<string, string>();
    styles.walkRules((rule) => {
      rule.walkDecls(/^(?:border-radius|--preview-cell-radius)$/, ({ prop, value }) => {
        radii.set(`${rule.selector} ${prop}`, value);
      });
    });

    expect(radii.get(".home-game-preview --preview-cell-radius")).toBe("3px");
    expect(radii.get(".home-game-preview__cell border-radius")).toBe("var(--preview-cell-radius)");
    expect(radii.get(".home-game-preview--backword .bw-letter-cell border-radius")).toBe("var(--preview-cell-radius)");
    expect(radii.get(".home-game-preview--backword .bw-guess-counter span border-radius")).toBe("2px");
  });

  it("illustrates Decifr with three increasingly accurate guesses below three faded rows", () => {
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();
    const rows = [...container.querySelectorAll<HTMLElement>(".home-game-preview--decifr .home-game-preview__row")];

    expect(rows.map((row) => row.childElementCount)).toEqual([6, 6, 6, 6, 6, 6]);
    expect(rows.map((row) => row.textContent)).toEqual(["", "", "", "DIRECT", "DEICER", "DECIFR"]);
    expect(rows.map((row) => Number(row.style.opacity || 1))).toEqual([0.08, 0.16, 0.28, 1, 1, 1]);
    expect(rows.slice(3).map((row) => [...row.children].map((cell) => cell.getAttribute("data-feedback")))).toEqual([
      ["rightPlace", "elsewhere", "elsewhere", "elsewhere", "elsewhere", "noMatch"],
      ["rightPlace", "rightPlace", "elsewhere", "elsewhere", "noMatch", "rightPlace"],
      Array(6).fill("rightPlace")
    ]);
  });

  it.each(["unavailable", "offline"] as const)("reserves the first slot when Decifr is %s", (status) => {
    testDecifr.missingStatus = "loading";
    const view = renderDashboard();
    const grid = view.container.querySelector(".home-dashboard__games-grid")!;
    expect(grid.firstElementChild).toHaveClass("home-dashboard-loading-card--decifr");

    testDecifr.missingStatus = status;
    view.rerender(<MemoryRouter><HomeDashboardPage /><CurrentRoute /></MemoryRouter>);
    expect(grid.firstElementChild).toHaveClass("home-dashboard__game--unavailable");
    expect(grid.firstElementChild).toHaveTextContent(status === "offline" ? "Offline" : "Unavailable today");
    expect(within(grid as HTMLElement).queryByRole("link", { name: /^Decifr/ })).not.toBeInTheDocument();
    expect(grid.children).toHaveLength(7);
  });

  it.each(["loaded", "loading", "unavailable"] as const)("puts WOTD first in the mobile reading order when %s", (state) => {
    testWordOfTheDay.state = state;
    const { container } = renderDashboard();
    const layout = container.querySelector(".home-dashboard__daily-layout")!;
    const panels = Array.from(layout.children).filter((child) => !child.classList.contains("home-dashboard__loading-label"));
    const wotdClass = state === "loading" ? "home-dashboard-loading-card--word-of-the-day"
      : state === "unavailable" ? "wotd-unavailable-card" : "wotd-widget";
    expect(panels[0]).toHaveClass(wotdClass);
    expect(panels[1]).toHaveClass("home-dashboard__games-grid");
    const compactCards = Array.from(panels[1].children).filter(card =>
      !card.matches(".home-dashboard-loading-card--decifr, .home-dashboard__game--unavailable"));
    const expectedOrder = ["backword", "crossword", "archive", "midword", "anagram", "weekly"];
    for (const [index, variant] of expectedOrder.entries()) {
      expect(compactCards[index]).toHaveClass(state === "loading"
        ? `home-dashboard-loading-card--${variant}` : `home-dashboard__game--${variant}`);
    }
  });

  it("uses a single column with compact Archive and WOTD cards at 540px and below", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const mobileStyles = styles.split("@media (width <= 540px) {")[1].split("\n}")[0];

    expect(styles).toContain("--home-compact-card-height: 95px;");
    expect(styles).toMatch(/\.wotd-card\s*\{[^}]*height:\s*var\(--home-compact-card-height\);/);
    for (const selector of ["home-dashboard-loading-card--word-of-the-day", "wotd-unavailable-card"]) {
      expect(styles).toMatch(new RegExp(String.raw`\.${selector}\s*\{[^}]*min-height:\s*var\(--home-compact-card-height\);`));
    }
    expect(mobileStyles).toMatch(/\.home-game-card--archive,\s*\.home-dashboard-loading-card--word-of-the-day,\s*\.home-dashboard-loading-card--archive\s*\{[^}]*min-height:\s*var\(--home-compact-card-height\);[^}]*height:\s*var\(--home-compact-card-height\);/);
    expect(mobileStyles).toMatch(/\.home-game-card--archive\s*\{[^}]*grid-template-rows:\s*1fr;[^}]*grid-template-areas:\s*"identity identity identity";/);
    expect(mobileStyles).toMatch(/\.home-dashboard__games-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);[^}]*grid-template-rows:\s*none;/);
    expect(mobileStyles).toMatch(/\.home-dashboard__game--unavailable,\s*\.home-dashboard-loading-card--decifr\s*\{\s*display:\s*none;/);
  });

  it("puts the issue below the title and groups mobile status, streak and crossword results in the footer", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const mobileLayout = styles.nodes.find((node) => node.type === "atrule" && node.params === "(width <= 540px)");

    expect(mobileLayout?.toString()).toMatch(/grid-template-areas:\s*"identity identity preview"\s*"score score preview"\s*"badges size preview";/);
    expect(mobileLayout?.toString()).toMatch(/\.home-game-card__badges\s*\{\s*grid-area:\s*badges;/);
    expect(mobileLayout?.toString()).toMatch(/\.home-crossword-card__result\s*\{\s*grid-area:\s*size;[^}]*margin-inline-end:\s*6px;/);
    expect(mobileLayout?.toString()).toContain(":not(.home-game-card--archive)");
  });

  it("puts crossword results at the trailing edge of the wider card footers", () => {
    const { container } = renderDashboard();
    expect(container.querySelector(".home-game-card__details > .home-crossword-card__result")).toHaveTextContent("9×9");
    expect(container.querySelector(".weekly-card__details > .home-crossword-card__result")).toHaveTextContent("13×13");

    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const resultRule = styles.nodes.find(node => node.type === "rule" && node.selector === ".home-dashboard__game .home-crossword-card__result");
    expect(resultRule?.toString()).toMatch(/grid-column:\s*2;[^}]*grid-row:\s*1;[^}]*justify-self:\s*end;/);
  });

  it.each([
    { label: "In Progress", complete: false, gaveUp: false, score: 2 },
    { label: "Solved", complete: true, gaveUp: false, score: 5 },
    { label: "Gave up", complete: true, gaveUp: true, score: 0 }
  ])("shows the correct crossword footer result for $label", ({ label, complete, gaveUp, score }) => {
    testAuth.value.entitlement = { isPro: true, expiresAt: null };
    const now = new Date().toISOString();
    const puzzles = [
      { kind: "daily", id: "quick", date: localDateString(), size: 9, title: "Quick Crossword, issue #122", dimensions: "9×9" },
      { kind: "weekly", id: "pro", date: localWeekStartString(), size: 13, title: "Pro Crossword, issue #23", dimensions: "13×13" }
    ] as const;
    for (const puzzle of puzzles) {
      createCrosswordStorage(undefined, { kind: puzzle.kind }).saveProgress({
        ...emptyProgress(puzzle),
        completedAt: complete ? now : null,
        completedClueIds: [1],
        gaveUpAt: gaveUp ? now : null,
        releaseDateScore: score
      });
    }

    renderDashboard();

    for (const { title, dimensions } of puzzles) {
      const card = screen.getByRole("link", { name: title });
      const result = card.querySelector(".home-crossword-card__result");
      const badge = within(card).getByLabelText(`Status: ${label}`);
      expect(badge).toHaveTextContent(label);
      if (label === "Solved") expect(badge.querySelector(".home-status__icon")).toHaveTextContent("✓");
      expect(result).toHaveTextContent(complete ? `${score}/ 5` : dimensions);
      expect(card.querySelectorAll(".home-game-card__score")).toHaveLength(complete ? 1 : 0);
      expect(card.querySelectorAll(".home-crossword-card__size")).toHaveLength(complete ? 0 : 1);
    }
  });

  it("keeps the Anagram grid position when its issue number has not loaded", () => {
    testDecifr.hasPuzzle = true;
    testIssueNumbers.value.anagram = null;
    const { container } = renderDashboard();
    const cards = container.querySelectorAll(".home-dashboard__games-grid > .home-dashboard__game");
    expect(cards).toHaveLength(7);
    expect(within(cards[5] as HTMLElement).getByRole("link", { name: "Anagram" })).toHaveAttribute("href", "/anagram");
    expect(within(cards[3] as HTMLElement).getByRole("link", { name: "Archive" })).toBeInTheDocument();
  });

  it("uses the Quick Crossword score treatment for earned Backword and Pro points", () => {
    testAuth.value = {
      entitlement: { isPro: true, expiresAt: null },
      ready: true,
      user: null
    };
    saveProgress({
      schemaVersion: 1,
      date: localDateString(),
      guesses: ["CASTLE", "CASTLE", "CASTLE"],
      completedAt: new Date().toISOString(),
      outcome: "won"
    });
    const weeklyPuzzle = { id: "current-weekly", date: localWeekStartString(), size: 13 } as const;
    const weeklyProgress = {
      ...emptyProgress(weeklyPuzzle),
      completedAt: new Date().toISOString(),
      completedClueIds: [1],
      isWeekly: true,
      releaseDateScore: 3
    };
    createCrosswordStorage(undefined, { kind: "weekly" }).saveProgress(weeklyProgress);

    renderDashboard();

    const backwordCard = screen.getAllByRole("link").find((link) => link.getAttribute("href") === "/backword");
    expect(backwordCard?.querySelector(".home-game-card__score")).toHaveTextContent("3/ 5");
    expect(backwordCard?.querySelector(".home-game-card__details")?.querySelector(".home-status")).toHaveClass("home-status");
    const proCard = screen.getAllByRole("link", { name: /^Pro Crossword/ })
      .find((link) => link.getAttribute("href") === "/weekly-crossword")!;
    const proScore = proCard.querySelector(".weekly-card__details > .home-crossword-card__result > .home-game-card__score");
    expect(proScore).toHaveTextContent("3/ 5");
    expect(proScore).toHaveClass("home-game-card__score");
    expect(proCard.querySelector(".weekly-card__details .home-game-card__badges .home-status")).toBeInTheDocument();
    expect(proCard.querySelector(".home-game-card__heading > .weekly-card__issue")).toBeInTheDocument();
    expect(proCard.querySelector(".home-game-card__badges > .home-game-card__streak")).toBeInTheDocument();
    expect(within(proCard).queryByText("13×13")).not.toBeInTheDocument();
    expect(proCard.querySelector(".weekly-card__details .home-game-card__streak")).toBeInTheDocument();
  });

  it("uses the menu upgrade treatment for the account link", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.bw-menu-upgrade,\s*\.auth-button\.auth-button--menu-upgrade\s*\{[^}]*\bborder:\s*1px solid rgb\(var\(--app-primary-rgb\) \/ 35%\)[^}]*\bborder-radius:\s*7px[^}]*\bfont-weight:\s*400[^}]*\bbackground:\s*transparent/);
    expect(styles).toContain(".home-dashboard__actions .auth-button { width: 120px; min-height: 40px; height: 40px;");
    expect(styles).toContain(".home-dashboard__actions .auth-button { width: 93px; min-height: 31px; height: 31px;");
  });

  it("places the profile rating bar below Profile on wide screens and below the logo on smaller screens", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toContain(".home-profile-rating-link {\n  display: grid;\n  width: min(340px, calc(100vw - 40px));\n  margin: 0;");
    expect(styles).toContain(".home-dashboard__header > .home-profile-rating-link { position: absolute; top: calc(max(20px, env(safe-area-inset-top)) + 54px); right: clamp(20px, 4vw, 60px); }");
    expect(styles).toMatch(/@media \(max-width: 1100px\) \{[\s\S]*?\.home-dashboard__header > \.home-profile-rating-link \{ position: static; grid-area: 2 \/ 1 \/ auto \/ -1; justify-self: center; \}/);
    expect(styles).toContain(".home-profile-rating-link__track { position: relative; display: block; height: 18px; }");
    expect(styles).toContain("animation: home-profile-rating-sync 2.5s ease-in-out infinite;");
    expect(styles).toContain("@keyframes home-profile-rating-sync { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }");
    expect(styles).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.home-profile-rating-link\.is-syncing \.home-profile-rating-link__fill\s*\{[^}]*animation:\s*none;/);
  });

  it("uses one grey surface for the weekly crossword dialog", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toContain(".weekly-modal { position: relative; width: min(100%, 520px); max-height: calc(100svh - 40px); overflow-y: auto; border: 1px solid var(--app-control); border-radius: 26px; background: var(--app-surface);");
    expect(styles).toMatch(/\.weekly-modal__hero\s*\{[^}]*display:\s*grid[^}]*height:\s*210px[^}]*place-items:\s*center[^}]*\}/);
    expect(styles).not.toMatch(/\.weekly-modal__hero\s*\{[^}]*\bbackground\s*:/);
  });

  it("uses the same title-to-issue spacing for all six games across breakpoints", () => {
    testDecifr.hasPuzzle = true;
    const { container } = renderDashboard();
    const headings = container.querySelectorAll(".home-game-card__heading");
    expect(headings).toHaveLength(6);
    for (const heading of headings) {
      expect(heading.children).toHaveLength(2);
      expect(heading.lastElementChild).toHaveClass("home-game-card__issue");
    }
    expect(container.querySelectorAll(".home-game-card__issue")).toHaveLength(6);

    const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const gaps: string[] = [];
    styles.walkRules(".home-game-card__heading", rule => {
      expect(rule.parent?.type).toBe("root");
      rule.walkDecls("gap", ({ value }) => { gaps.push(value); });
    });
    expect(gaps).toEqual(["4px"]);
  });

  it("centres branding between equal top and bottom spaces within compact cards", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    for (const selector of ["home-game-card", "weekly-card", "home-game-card--anagram"]) {
      const rule = styles.match(new RegExp(`^\\.${selector}\\s*\\{([^}]+)\\}`, "m"))![1];
      expect(rule).toContain("grid-template-rows: minmax(32px, 1fr) auto minmax(32px, 1fr);");
    }
    expect(styles).toMatch(/\.midword-home-card__details\s*\{[^}]*align-self:\s*end;/);
    expect(styles).not.toMatch(/\.home-game-card__description\s*\{[^}]*(?:grid-area|position):/);
    expect(styles).not.toMatch(/\.home-crossword-card__size\s*\{[^}]*(?:grid-area|position):/);
    expect(styles).toMatch(/\.home-game-card--crossword\s*\{[^}]*row-gap:\s*0;/);
    expect(styles).toMatch(/\.weekly-card\s*\{[^}]*row-gap:\s*0;/);

    const stylesheet = parse(styles);
    for (const selector of [".home-game-card__title", ".weekly-card__title", ".anagram-home-card__identity strong"]) {
      const rule = stylesheet.nodes.find(node => node.type === "rule" && node.selector === selector)?.toString() ?? "";
      const letterSpacing = rule.match(/letter-spacing:\s*([\d.]+em)/)?.[1];
      expect(letterSpacing).toBeDefined();
      expect(rule).toContain(`padding-left: ${letterSpacing};`);
    }
  });

  it("keeps scores at the bottom left, status at the centre, and streaks at the top right", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const midwordStyles = readFileSync(resolve(process.cwd(), "src/features/midword/midword.css"), "utf8");
    const nativeTheme = readFileSync(resolve(process.cwd(), "../Backword/Theme/AppTheme.swift"), "utf8");
    const nativeHeight = nativeTheme.match(/cardHeightSmall: CGFloat = (\d+)/)![1];

    for (const selector of ["home-game-card", "weekly-card", "home-dashboard-loading-card"]) {
      expect(styles).toMatch(new RegExp(`\\.${selector}\\s*\\{[^}]*min-height:\\s*${nativeHeight}px;`));
    }
    expect(styles).not.toMatch(/\.home-game-card\s*\{[^}]*min-height:\s*160px;/);
    expect(styles).toMatch(/\.home-game-card__score\s*\{[^}]*grid-column:\s*1;[^}]*grid-row:\s*1;[^}]*justify-self:\s*start;[^}]*align-self:\s*end;/);
    expect(styles).toMatch(/\.home-game-card__streak\s*\{[^}]*grid-area:\s*streak;[^}]*justify-self:\s*end;[^}]*align-self:\s*start;/);
    expect(styles).toMatch(/\.weekly-card__status\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1;[^}]*justify-self:\s*center;/);
    for (const selector of ["home-game-card__details", "anagram-home-card__details", "midword-home-card__details"]) {
      expect(styles).toContain(`.${selector} > .home-status`);
    }
    const midwordLogoHeight = nativeTheme.match(/midwordHomeCardLogoHeight: CGFloat = (\d+)/)![1];
    expect(styles).toMatch(/\.home-game-card__logo\s*\{[^}]*height:\s*48px;/);
    expect(styles).toMatch(/\.home-game-card--backword\s*\{[^}]*row-gap:\s*4px;/);
    expect(midwordStyles).toMatch(new RegExp(`\\.midword-home-card__identity img\\s*\\{[^}]*height:\\s*${midwordLogoHeight}px;`));
  });

  it("uses smaller iOS-style streak pills with flames matching the shared text colour", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const badgeRule = styles.match(/^\.home-status,\n\.home-game-card__streak\s*\{([^}]+)\}/m)![1];
    expect(badgeRule).toContain("padding: 5px 10px;");
    expect(badgeRule).toContain("border-radius: 12px;");
    expect(badgeRule).toContain("font-size: 11px;");
    expect(badgeRule).toContain("font-weight: 900;");
    expect(badgeRule).toContain("line-height: 16px;");
    expect(badgeRule).toContain("color: var(--home-card-badge-foreground);");
    expect(styles).toMatch(/\.home-game-card__streak-icon\s*\{[^}]*color:\s*currentColor;/);
  });

  it.each(["light", "dark"])("uses the iOS %s foreground for every Home card's status and streak", theme => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const palette = new Map<string, string>();
    styles.walkRules(theme === "light" ? 'html[data-theme="light"]' : ":root", rule => {
      rule.walkDecls(({ prop, value }) => { palette.set(prop, value); });
    });
    expect(palette.get("--home-card-badge-foreground")).toBe(theme === "light" ? "#ffffff" : "#efefef");

    for (const filename of ["src/styles.css", "src/features/midword/midword.css", "src/features/home/homeDesktopGrid.css"]) {
      const stylesheet = parse(readFileSync(resolve(process.cwd(), filename), "utf8"));
      stylesheet.walkRules(rule => {
        if (!rule.selectors.some(selector => /\.(?:home-status|home-game-card__streak)(?:[\s:,.{)]|$)/.test(selector))) return;
        rule.walkDecls("color", declaration => {
          expect(declaration.value).toBe("var(--home-card-badge-foreground)");
        });
      });
    }
    const desktopStyles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));
    const badgeSelector = ".home-dashboard__games-grid .home-dashboard__game :is(.home-status, .home-game-card__streak)";
    const badgeRule = desktopStyles.nodes.find(node => node.type === "rule" && node.selector === badgeSelector);
    expect(badgeRule?.toString()).toContain("color: var(--home-card-badge-foreground);");
    expect(badgeRule?.toString()).toContain("background: color-mix(in srgb, var(--home-card-badge-tint) 12%, transparent);");
  });

  it("matches the iOS light Backword card surface", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toContain('html[data-theme="light"] .home-game-card--backword {\n  background: color(display-p3 0.670 0.655 0.845);');
    expect(styles).toContain('html[data-theme="light"] .home-game-card--backword .home-game-card__score small { color: rgb(255 255 255 / 58%); }');
    expect(styles).toContain('html[data-theme="light"] .home-game-card--backword .home-game-card__score.is-perfect strong { color: #c6f6b5; }');
  });

  it("keeps Home status pills borderless and outlines their status icons", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).not.toMatch(/\.home-status\s*\{[^}]*\bborder:\s*1px/);
    expect(styles).toMatch(/\.home-status__icon\s*\{[^}]*\bborder:\s*1\.5px solid currentColor/);
  });

  it("uses the theme-specific Quick Crossword card gradients with light text", () => {
    renderDashboard();
    const card = screen.getByRole("link", { name: /^Quick Crossword(?:, issue #\d+)?$/ });
    expect(card).toHaveClass("home-game-card--crossword");

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const cardRule = styles.match(/^\.home-game-card--crossword\s*\{([^}]+)\}/m)![1];
    expect(cardRule).toContain("background: linear-gradient(to top right, #74292c, #d1373a);");
    expect(styles).toMatch(/html\[data-theme="light"\] \.home-game-card--crossword\s*\{[^}]*background: var\(--quick-crossword-gradient\);/);
    const gradient = styles.match(/--quick-crossword-gradient:([^;]+);/)![1];
    expect(gradient).toContain("radial-gradient(ellipse 76% 100% at 110% 26%, #ff4b3d 20%");
    expect(gradient).toContain("linear-gradient(155deg, #342727 4%, #75332d 51%, #a1342d 100%)");
    expect(cardRule).toContain("--app-text-primary: #fff6f3;");
    expect(cardRule).toContain("--app-text-secondary: #ffe8e3;");
  });

  it.each([false, true])("gives the web Pro card a metallic fill and gradient border (Pro: %s)", (isPro) => {
    testAuth.value.entitlement = isPro ? { isPro: true, expiresAt: null } : null;
    const { container } = renderDashboard();
    expect(container.querySelector(".weekly-card")).toBeInTheDocument();
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const cardRule = styles.match(/^\.weekly-card\s*\{([^}]+)\}/m)![1];
    expect(cardRule).toContain("border: 2px solid transparent;");
    expect(cardRule).toContain("--weekly-card-glow: 4%;");
    expect(cardRule).toContain("rgb(255 193 77 / 3%) 75%) padding-box");
    expect(cardRule).toContain("linear-gradient(135deg, #1c1c1e, #000000) padding-box");
    expect(cardRule).toContain("linear-gradient(135deg, color(srgb 0.85 0.65 0.25), color(srgb 0.78 0.52 0.2), color(srgb 0.85 0.65 0.25)) border-box");
    expect(cardRule).toContain("--app-text-primary: #eeeeee;");
    expect(styles).toMatch(/\.weekly-card:hover,\s*\.weekly-card:focus-visible\s*\{[^}]*--weekly-card-glow:\s*5%;/);
    expect(styles).toMatch(/\.weekly-card:focus-visible\s*\{[^}]*outline:\s*2px solid #ffd27a;/);
    expect(styles).not.toMatch(/html\[data-theme="light"\] \.weekly-card(?:[:\s][^{]*)?\s*\{[^}]*background:/);
  });

  it("matches native Pro title and metadata colours on the compact card while keeping Unlock white", () => {
    const { container } = renderDashboard();
    expect(container.querySelector(".weekly-card .home-status--pro-only")).toHaveTextContent(/^Unlock$/);
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const nativeTheme = readFileSync(resolve(process.cwd(), "../Backword/Theme/AppTheme.swift"), "utf8");
    const nativeStops = nativeTheme.match(/static let pro = LinearGradient\(\s*colors:\s*\[([\s\S]*?)\]/)![1];
    const stops = Array.from(nativeStops.matchAll(/Color\(red: ([\d.]+), green: ([\d.]+), blue: ([\d.]+)\)/g),
      (match) => `color(srgb ${Number(match[1])} ${Number(match[2])} ${Number(match[3])})`);
    expect(stops).toHaveLength(3);
    const titleRule = styles.match(/^\.weekly-card__title\s*\{([^}]+)\}/m)![1];
    expect(titleRule).toContain(`linear-gradient(135deg, ${stops.join(", ")})`);
    const cardRule = styles.match(/^\.weekly-card\s*\{([^}]+)\}/m)![1];
    expect(cardRule).toContain(`linear-gradient(135deg, ${stops.join(", ")}) border-box`);
    expect(titleRule).toContain("background-clip: text;");
    expect(styles).toMatch(/\.weekly-card__issue\s*\{[^}]*color:\s*color\(srgb 0\.92 0\.72 0\.22 \/ 0\.58\);/);
    expect(styles).toMatch(/\.weekly-card\s*\{[^}]*--app-text-secondary:\s*#777777;[^}]*--app-accent:\s*color\(srgb 0\.2 0\.467 0\.694\);/);
    expect(styles).toMatch(/\.home-status\s*\{[^}]*color:\s*var\(--home-card-badge-foreground\);/);
    expect(styles).not.toContain('html[data-theme="light"] .weekly-card__title');
  });

  it("keeps the Intervls home card borderless at rest in both themes", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).not.toContain(".home-game-card--backword::after");
    expect(styles).toContain("border: 1px solid transparent;");
    expect(styles).toContain(".home-game-card:focus-visible::after { border-color: var(--app-text-primary); }");
  });

  it("uses the Anagram surface and ink for Home cards", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toContain('src: url("/fonts/Outfit-Black.ttf") format("truetype");');
    expect(styles).toContain('--anagram-home-card-accent: var(--anagram-surface);');
    expect(styles).toMatch(/\.home-game-card--anagram\s*\{[^}]*padding:\s*12px 18px[^}]*color:\s*var\(--anagram-home-card-foreground\)[^}]*background:\s*var\(--anagram-home-card-accent\)/);
    expect(styles).toMatch(/\.home-game-card--anagram \.home-status\s*\{[^}]*border:\s*0[^}]*color:\s*var\(--home-card-badge-foreground\)[^}]*background:\s*color-mix\(in srgb, var\(--anagram-home-card-foreground\) 12%, transparent\)/);
    expect(styles).toMatch(/\.home-game-card--anagram \.home-game-card__streak\s*\{[^}]*color:\s*var\(--home-card-badge-foreground\)/);
    expect(styles).toMatch(/\.home-game-card__stats\s*\{[^}]*display:\s*contents;/);
    expect(styles).toMatch(/\.anagram-home-card__identity strong\s*\{[^}]*font-weight:\s*900/);
  });

  it("centres the 56-pixel coral waveform below the Home wordmark and hides it with the footer", () => {
    renderDashboard();

    const homeLink = screen.getByRole("link", { name: "Intervls home" });
    const wordmark = within(homeLink).getByRole("img", { name: "Intervls" });
    const waveform = wordmark.parentElement?.nextElementSibling;

    expect(homeLink).toHaveClass("grid", "justify-items-center");
    expect(waveform).toHaveClass("home-dashboard__waveform");
    expect(waveform).toHaveAttribute("aria-hidden", "true");

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.home-dashboard__waveform \{[^}]*width: 56px;[^}]*height: 56px;[^}]*padding-block: 17px;[^}]*background: url\("\/brand\/intervls-coral\.png"\) center top \/ 100% auto no-repeat content-box;/);
    expect(styles).toMatch(/@media \(max-width: 680px\) \{\s*\.site-footer \{ display: none; \}\s*\.home-dashboard__waveform \{ display: none; \}/);
  });

  it("adds the Pro mark to the header logo for an active Pro account", () => {
    testAuth.value = {
      entitlement: { isPro: true, expiresAt: null },
      ready: true,
      user: { id: "pro-player" }
    };
    renderDashboard();

    expect(within(screen.getByRole("link", { name: "Intervls home" })).getByRole("img", { name: "Pro" }))
      .toHaveClass("brand-logo__pro");
  });

  it.each([
    [
      "In Progress",
      { schemaVersion: 1, date: localDateString(), guesses: ["CASTLE"], completedAt: null, outcome: "inProgress" }
    ],
    [
      "2 guesses",
      { schemaVersion: 1, date: localDateString(), guesses: ["CASTLE", "CASTLE"], completedAt: new Date().toISOString(), outcome: "won" }
    ],
    [
      "Failed",
      { schemaVersion: 1, date: localDateString(), guesses: Array(5).fill("CASTLE"), completedAt: new Date().toISOString(), outcome: "failed" }
    ]
  ])("derives the Backword %s status from saved progress", (label, progress) => {
    saveProgress(progress);
    renderDashboard();

    expect(screen.getByLabelText(`Status: ${label}`)).toBeInTheDocument();
  });

  it("sends non-Pro players directly to the web Pro page from the weekly crossword", () => {
    renderDashboard();

    expect(screen.getAllByRole("link", { name: /^Pro Crossword/ }).find((link) => link.getAttribute("href") === "/pro?return_to=%2Fweekly-crossword"))
      .toHaveAttribute(
      "href",
      "/pro?return_to=%2Fweekly-crossword"
    );
    expect(screen.queryByRole("dialog", { name: "The full game experience" })).not.toBeInTheDocument();
  });

  it("links an active Pro account to the playable weekly crossword", () => {
    testAuth.value = {
      entitlement: { isPro: true, expiresAt: null },
      ready: true,
      user: { id: "pro-player" }
    };
    renderDashboard();

    expect(screen.getAllByRole("link", { name: /^Pro Crossword/ }).find((link) => link.getAttribute("href") === "/weekly-crossword"))
      .toBeDefined();
  });
});
