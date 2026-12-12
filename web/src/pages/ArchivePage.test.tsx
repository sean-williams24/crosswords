import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "postcss";
import { ArchivePage } from "./ArchivePage";

const repositories = vi.hoisted(() => ({
  decifr: {
    getArchiveMonths: vi.fn(async () => ["2026-12", "2026-11"]),
    getArchiveMonth: vi.fn(async (month: string) => month === "2026-12"
      ? [{ date: "2026-12-08", answer: "LETTER" }]
      : [{ date: "2026-11-30", answer: "PLANET" }])
  },
  midword: {
    getArchiveMonths: vi.fn(async () => ["2026-10"]),
    getArchiveMonth: vi.fn(async () => [{ id: "midword-1", date: "2026-10-04", puzzleNumber: 4, firstWord: "BANK", secondWord: "BOOK", answer: "NOTE", alternatives: [] }])
  },
  anagram: {
    getArchiveMonths: vi.fn(async () => ["2026-08"]),
    getArchiveMonth: vi.fn(async () => [{ id: "anagram-1", date: "2026-08-04", puzzleNumber: 4, schemaVersion: 1,
      answer: "TRIANGLE", acceptedAnswers: ["INTEGRAL"], initialScramble: "RAGTLINE" }])
  },
  backword: {
    getArchiveMonths: vi.fn(async () => ["2026-08", "2026-07"]),
    getArchiveMonth: vi.fn(async (month: string) => month === "2026-08" ? [{
      id: "word-1", puzzleNumber: 7, date: "2026-08-06", word: "CASTLE", clue: "Fortress"
    }] : [{ id: "word-2", puzzleNumber: 6, date: "2026-07-30", word: "PLANET", clue: "World" }])
  },
  crossword: {
    getArchiveMonths: vi.fn(async () => ["2026-08"]),
    getArchiveMonth: vi.fn(async (kind: "daily" | "weekly") => [{
      id: `${kind}-1`, puzzleNumber: 12, date: "2026-08-05", size: kind === "weekly" ? 13 : 9,
      cells: Array.from({ length: kind === "weekly" ? 13 : 9 }, () => Array.from({ length: kind === "weekly" ? 13 : 9 }, () => ({ letter: null, clueNumber: null, acrossClueId: null, downClueId: null }))),
      clues: [{ id: 1, number: 1, direction: "across", text: "Test", hint: "Test", answer: "AB", startRow: 0, startCol: 0, length: 2 }]
    }])
  }
}));

const auth = vi.hoisted(() => ({
  value: {
    entitlement: { isPro: true, expiresAt: null } as { isPro: boolean; expiresAt: string | null } | null,
    entitlementReady: true,
    ready: true,
    user: { id: "pro-player" } as { id: string } | null
  }
}));

const cloud = vi.hoisted(() => {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    abortSignal: vi.fn()
  };
  return { query, from: vi.fn(() => query) };
});

vi.mock("../lib/supabase", () => ({ supabase: { from: cloud.from } }));
vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => auth.value }));
vi.mock("../features/auth/AuthButton", () => ({ AuthButton: () => <a href="/sign-in">Sign in</a> }));
vi.mock("../features/backword/components/GameMenu", () => ({ GameMenu: () => <button type="button">Menu</button> }));
vi.mock("../features/backword/repository", () => ({ createBackwordRepository: () => repositories.backword }));
vi.mock("../features/midword/repository", () => ({ createMidwordRepository: () => repositories.midword }));
vi.mock("../features/anagram/repository", () => ({ createAnagramRepository: () => repositories.anagram }));
vi.mock("../features/crossword/repository", () => ({ createCrosswordRepository: () => repositories.crossword }));
vi.mock("../features/sixLetter/daily", async (importOriginal) => ({
  ...await importOriginal<typeof import("../features/sixLetter/daily")>(),
  loadDecifrArchiveMonths: repositories.decifr.getArchiveMonths,
  loadDecifrArchiveMonth: repositories.decifr.getArchiveMonth
}));

function BrowserBackButton() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate(-1)}>Browser Back</button>;
}

describe("ArchivePage", () => {
  beforeEach(() => {
    localStorage.clear();
    cloud.from.mockClear();
    for (const operation of Object.values(cloud.query)) operation.mockClear();
    cloud.query.abortSignal.mockReset().mockResolvedValue({ data: [] });
    auth.value = { entitlement: { isPro: true, expiresAt: null }, entitlementReady: true, ready: true, user: { id: "pro-player" } };
    repositories.backword.getArchiveMonths.mockClear();
    repositories.anagram.getArchiveMonths.mockClear();
    repositories.midword.getArchiveMonths.mockClear();
    repositories.midword.getArchiveMonth.mockClear();
    repositories.anagram.getArchiveMonth.mockClear();
    repositories.backword.getArchiveMonth.mockClear();
    repositories.crossword.getArchiveMonths.mockClear();
    repositories.crossword.getArchiveMonth.mockClear();
    repositories.decifr.getArchiveMonths.mockClear();
    repositories.decifr.getArchiveMonth.mockClear();
  });

  afterEach(() => vi.useRealTimers());

  it("redirects non-Pro visitors to the subscription page before loading archive data", () => {
    auth.value = { entitlement: null, entitlementReady: true, ready: true, user: null };
    render(<MemoryRouter initialEntries={["/archive?game=weekly"]}><Routes>
      <Route element={<ArchivePage />} path="/archive" />
      <Route element={<p>Subscription destination</p>} path="/pro" />
    </Routes></MemoryRouter>);

    expect(screen.getByText("Subscription destination")).toBeInTheDocument();
    expect(repositories.backword.getArchiveMonths).not.toHaveBeenCalled();
    expect(repositories.decifr.getArchiveMonths).not.toHaveBeenCalled();
  });

  it("loads Backword first and links its selected month with a dated route", async () => {
    render(<MemoryRouter><ArchivePage /></MemoryRouter>);

    const archiveEntry = await screen.findByRole("link", { name: /New/i });
    expect(archiveEntry).toHaveAttribute("href", "/backword/2026-08-06");
    expect(repositories.backword.getArchiveMonth).toHaveBeenCalledWith("2026-08");
    expect(screen.getAllByRole("button", { name: "Backword" })[0]).toHaveAttribute("aria-pressed", "true");
  });

  it("places the archive label after the page title at every viewport size", async () => {
    render(<MemoryRouter><ArchivePage /></MemoryRouter>);

    await screen.findByRole("link", { name: /New/i });

    const heading = screen.getByRole("heading", { name: "Archive", level: 1 });
    expect(heading.nextElementSibling).toHaveTextContent("PLAY PAST GAMES");
  });

  it("switches games and loads the selected crossword archive", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ArchivePage /></MemoryRouter>);
    await screen.findByRole("link", { name: /New/i });

    await user.click(screen.getByRole("button", { name: "Quick Crossword" }));

    await waitFor(() => expect(repositories.crossword.getArchiveMonth).toHaveBeenCalledWith("daily", "2026-08"));
    expect(await screen.findByRole("link", { name: /New/i })).toHaveAttribute("href", "/crossword/2026-08-05");
  });

  it("restores the selected game and month when going back from a puzzle", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/", "/archive"]}>
      <BrowserBackButton />
      <Routes>
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/archive" element={<ArchivePage />} />
        <Route path="/decifr/:date" element={<h1>Decifr puzzle</h1>} />
      </Routes>
    </MemoryRouter>);

    const gameTab = () => screen.getAllByRole("button", { name: "Decifr" })[0];
    const olderMonth = () => screen.getAllByRole("button", { name: "November 2026" })[0];
    await user.click(gameTab());
    const [november] = await screen.findAllByRole("button", { name: "November 2026" });
    await user.click(november);
    await user.click(await screen.findByRole("link", { name: /Nov 30/ }));
    expect(screen.getByRole("heading", { name: "Decifr puzzle" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Browser Back" }));
    const restoredPuzzle = await screen.findByRole("link", { name: /Nov 30/ });
    expect(restoredPuzzle).toHaveAttribute("href", "/decifr/2026-11-30");
    expect(gameTab()).toHaveAttribute("aria-pressed", "true");
    expect(olderMonth()).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Browser Back" }));
    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
  });

  it("remembers a game's selected month when switching archive tabs", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/archive?game=decifr&month=2026-11"]}><ArchivePage /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: /Nov 30/ })).toHaveAttribute("href", "/decifr/2026-11-30");

    await user.click(screen.getByRole("button", { name: "Quick Crossword" }));
    expect(await screen.findByRole("link", { name: /Aug 5/ })).toHaveAttribute("href", "/crossword/2026-08-05");
    await user.click(screen.getAllByRole("button", { name: "Decifr" })[0]);

    expect(await screen.findByRole("link", { name: /Nov 30/ })).toHaveAttribute("href", "/decifr/2026-11-30");
    expect(repositories.decifr.getArchiveMonth).toHaveBeenCalledExactlyOnceWith("2026-11");
  });

  it("opens a dated Anagram from the Pro archive without exposing its answer", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ArchivePage /></MemoryRouter>);
    await screen.findByRole("link", { name: /New/i });

    await user.click(screen.getAllByRole("button", { name: "Anagram" })[0]);

    await waitFor(() => expect(repositories.anagram.getArchiveMonth).toHaveBeenCalledWith("2026-08"));
    expect(await screen.findByRole("link", { name: /New/i })).toHaveAttribute("href", "/anagram/2026-08-04");
    expect(screen.queryByText("TRIANGLE")).not.toBeInTheDocument();
  });
  it("opens Midword from its own cached archive month without exposing puzzle content", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/archive?game=midword"]}><ArchivePage /></MemoryRouter>);
    const entry = await screen.findByRole("link", { name: /New/i });
    expect(entry).toHaveAttribute("href", "/midword/2026-10-04");
    expect(repositories.midword.getArchiveMonth).toHaveBeenCalledWith("2026-10");
    for (const word of ["BANK", "NOTE", "BOOK"]) expect(screen.queryByText(word)).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Anagram" })[0]);
    await screen.findByRole("link", { name: /New/i });
    await user.click(screen.getAllByRole("button", { name: "Midword" })[0]);
    expect(await screen.findByRole("link", { name: /New/i })).toHaveAttribute("href", "/midword/2026-10-04");
    expect(repositories.midword.getArchiveMonth).toHaveBeenCalledTimes(1);
  });

  it("opens Decifr by release month and displays the signed-in player's saved progress", async () => {
    const user = userEvent.setup();
    const date = "2026-12-08";
    localStorage.setItem(`intervls:deduce:v1:puzzle:${date}`, JSON.stringify({ date, answer: "LETTER" }));
    localStorage.setItem(`intervls:deduce:v1:pro-player:progress:${date}`, JSON.stringify({
      pending: false, progress: { schemaVersion: 1, date, guesses: ["TELLER"], updatedAt: `${date}T10:00:00Z` }
    }));
    render(<MemoryRouter initialEntries={["/archive?game=decifr"]}><ArchivePage /></MemoryRouter>);

    expect(await screen.findByRole("link", { name: /In Progress/i })).toHaveAttribute("href", `/decifr/${date}`);
    expect(repositories.decifr.getArchiveMonth).toHaveBeenCalledExactlyOnceWith("2026-12");
    expect(screen.queryByText("LETTER")).not.toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "November 2026" })[0]);
    expect(await screen.findByRole("link", { name: /New/i })).toHaveAttribute("href", "/decifr/2026-11-30");
    expect(repositories.decifr.getArchiveMonth).toHaveBeenCalledWith("2026-11");
    expect(screen.queryByText("PLANET")).not.toBeInTheDocument();
  });

  it("shows Decifr results from another device before opening any game, even for older unfinished releases", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 10, 12));
    const dates = ["2026-12-10", "2026-12-09", "2026-12-08", "2026-12-07"];
    repositories.decifr.getArchiveMonth.mockResolvedValueOnce(dates.map((date) => ({ date, answer: "LETTER" })));
    const entry = (date: string, status: string, guessCount: number) => ({
      content_key: date, status, progress_rank: guessCount, client_updated_at: `${date}T10:00:00Z`
    });
    cloud.query.abortSignal.mockResolvedValueOnce({ data: [
      entry(dates[0], "solved", 3), entry(dates[1], "failed", 6), entry(dates[2], "in_progress", 2)
    ] });

    render(<MemoryRouter initialEntries={["/archive?game=decifr"]}><ArchivePage /></MemoryRouter>);

    const solved = await screen.findByRole("link", { name: /, Solved$/ });
    expect(solved).toHaveAttribute("href", `/decifr/${dates[0]}`);
    expect(solved).toHaveTextContent("4/5");
    const failed = screen.getByRole("link", { name: /, Failed$/ });
    expect(failed).toHaveAttribute("href", `/decifr/${dates[1]}`);
    expect(failed).toHaveTextContent("0/5");
    expect(screen.getByRole("link", { name: /, In Progress$/ })).toHaveAttribute("href", `/decifr/${dates[2]}`);
    expect(screen.getByRole("link", { name: /, New$/ })).toHaveAttribute("href", `/decifr/${dates[3]}`);
    expect(cloud.from).toHaveBeenCalledExactlyOnceWith("game_progress");
    expect(cloud.query.eq.mock.calls).toEqual([["user_id", "pro-player"], ["game_type", "deduce"]]);
    expect(cloud.query.gte).toHaveBeenCalledExactlyOnceWith("content_key", "2026-12-01");
    expect(cloud.query.lt).toHaveBeenCalledExactlyOnceWith("content_key", "2027-01-01");
  });

  it("retains the signed-in player's last archive status when the cloud is unavailable", async () => {
    const date = "2026-12-08";
    cloud.query.abortSignal.mockResolvedValueOnce({ data: [{
      content_key: date, status: "in_progress", progress_rank: 2, client_updated_at: `${date}T10:00:00Z`
    }] });
    const archive = <MemoryRouter initialEntries={["/archive?game=decifr"]}><ArchivePage /></MemoryRouter>;
    const view = render(archive);
    expect(await screen.findByRole("link", { name: /, In Progress$/ })).toHaveAttribute("href", `/decifr/${date}`);
    view.unmount();

    cloud.query.abortSignal.mockResolvedValueOnce({ error: new Error("Offline") });
    render(archive);
    expect(await screen.findByRole("link", { name: /, In Progress$/ })).toHaveAttribute("href", `/decifr/${date}`);
  });

  it("uses Quick as the compact crossword archive label", async () => {
    render(<MemoryRouter><ArchivePage /></MemoryRouter>);

    await screen.findByRole("link", { name: /New/i });

    expect(screen.getByRole("button", { name: "Quick" })).toBeInTheDocument();
  });

  it.each([false, true])("emphasises selected game text without a capsule (compact: %s)", async (compact) => {
    const user = userEvent.setup();
    const view = render(<MemoryRouter><ArchivePage /></MemoryRouter>);
    await screen.findByRole("link", { name: /New/i });

    // JSDOM does not evaluate media queries; apply the compact rules explicitly.
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const style = document.createElement("style");
    styles.walkRules((rule) => {
      const isCompactRule = rule.parent?.type === "atrule" && rule.parent.name === "media" && rule.parent.params === "(max-width: 900px)";
      if (rule.selector.includes(".archive-tabs") && (rule.parent?.type === "root" || (compact && isCompactRule))) {
        style.textContent += rule.toString();
      }
    });
    document.head.append(style);
    try {
      const selector = view.container.querySelector<HTMLElement>(compact ? ".archive-tabs--compact" : ".archive-sidebar .archive-tabs")!;
      const backword = within(selector).getByRole("button", { name: "Backword" });
      const anagram = within(selector).getByRole("button", { name: "Anagram" });
      const expectTextSelection = (selected: HTMLElement, unselected: HTMLElement) => {
        expect(selected).toHaveAttribute("aria-pressed", "true");
        expect(unselected).toHaveAttribute("aria-pressed", "false");
        expect(getComputedStyle(selected).fontSize).toBe(compact ? "14px" : "16px");
        expect(getComputedStyle(unselected).fontSize).toBe(compact ? "12px" : "14px");
        expect(getComputedStyle(selected).color).not.toBe(getComputedStyle(unselected).color);
        for (const button of [selected, unselected]) {
          expect(getComputedStyle(button).backgroundColor).toBe("rgba(0, 0, 0, 0)");
          expect(getComputedStyle(button).borderTopColor).toBe("rgba(0, 0, 0, 0)");
        }
      };

      expectTextSelection(backword, anagram);
      await user.click(anagram);
      expectTextSelection(anagram, backword);
    } finally {
      style.remove();
    }
  });

  it("opens the game type selected by a home archive link", async () => {
    render(<MemoryRouter initialEntries={["/archive?game=weekly"]}><ArchivePage /></MemoryRouter>);

    await waitFor(() => expect(repositories.crossword.getArchiveMonth).toHaveBeenCalledWith("weekly", "2026-08"));
    expect(screen.getAllByRole("button", { name: "Pro Crossword" })[0]).toHaveAttribute("aria-pressed", "true");
  });
});
