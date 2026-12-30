import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DecifrHomeCard } from "../features/sixLetter/DecifrHomeCard";
import type { DecifrProgress } from "../features/sixLetter/daily";
import { DecifrPage } from "./DecifrPage";

const server = vi.hoisted(() => ({
  account: "player" as string | undefined,
  isPro: true,
  entitlementReady: true,
  online: true,
  saved: new Map<string, DecifrProgress>(),
  requests: [] as string[],
  puzzleRequests: [] as string[]
}));

vi.mock("../features/auth/AuthProvider", () => ({
  useAuth: () => ({
    ready: true,
    user: server.account ? { id: server.account } : null,
    entitlement: { isPro: !!server.account && server.isPro },
    entitlementReady: server.entitlementReady
  })
}));
vi.mock("../features/home/useHomeGameIssueNumbers", () => ({
  useHomeGameIssueNumbers: () => ({ backword: 1 })
}));

vi.mock("../lib/supabase", () => ({
  supabase: {
    from(table: string) {
      const filters: Record<string, string> = {};
      return {
        select() { return this; },
        eq(column: string, value: string) { filters[column] = value; return this; },
        abortSignal() { return this; },
        async maybeSingle() {
          if (!server.online) return { error: new Error("offline") };
          if (table === "deduce_puzzles") {
            server.puzzleRequests.push(filters.date);
            const answers: Record<string, string> = { "2026-12-07": "LETTER", "2026-12-08": "PLANET" };
            const answer = answers[filters.date];
            return { data: answer ? { date: filters.date, answer } : null };
          }
          const payload = server.saved.get(`${filters.user_id}:${filters.content_key}`);
          return { data: payload ? { payload } : null };
        }
      };
    },
    rpc(name: string, params: { p_account_id: string; p_date: string; p_guesses: string[]; p_updated_at: string }) {
      if (name === "deduce_rating_history") return { abortSignal: async () => ({ data: [] }) };
      return this.merge(params);
    },
    async merge(params: { p_account_id: string; p_date: string; p_guesses: string[]; p_updated_at: string }) {
      if (!server.online) return { error: new Error("offline") };
      const key = `${params.p_account_id}:${params.p_date}`;
      server.requests.push(key);
      const data = { schemaVersion: 1 as const, date: params.p_date, guesses: params.p_guesses, updatedAt: params.p_updated_at };
      server.saved.set(key, data);
      return { data };
    }
  }
}));

const page = () => <MemoryRouter><DecifrPage /></MemoryRouter>;

function ProDestination() {
  const location = useLocation();
  return <p>{new URLSearchParams(location.search).get("return_to")}</p>;
}

const datedPage = (date: string) => <MemoryRouter initialEntries={[`/decifr/${date}`]}><Routes>
  <Route path="/decifr/:date" element={<DecifrPage />} />
  <Route path="/pro" element={<ProDestination />} />
</Routes></MemoryRouter>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 12));
  server.account = "player";
  server.online = true;
  server.isPro = true;
  server.entitlementReady = true;
  server.saved.clear();
  server.requests.length = 0;
  server.puzzleRequests.length = 0;
  localStorage.clear();
  localStorage.setItem("intervls:decifr:instructionsSeen", "true");
  localStorage.setItem("intervls:decifr:infoTipSeen", "true");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("hides invalid-word feedback two seconds after the latest rejection without using a guess", async () => {
  vi.useRealTimers();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 7, 12));
  await act(async () => { render(page()); });

  for (const key of [..."zxzxzx", "Enter"]) fireEvent.keyDown(window, { key });
  expect(screen.getByRole("alert")).toHaveTextContent("Not a valid word");

  act(() => { vi.advanceTimersByTime(1_500); });
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));
  act(() => { vi.advanceTimersByTime(1_999); });
  expect(screen.getByRole("alert")).toHaveTextContent("Not a valid word");

  act(() => { vi.advanceTimersByTime(1); });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Current guess, Z X Z X Z X" })).toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("0 of 6");
  expect(server.requests).toEqual([]);
});

it("restores the archived round and keeps its date when local midnight passes", async () => {
  vi.setSystemTime(new Date(2026, 11, 8, 12));
  const date = "2026-12-07";
  server.saved.set(`player:${date}`, {
    schemaVersion: 1, date, guesses: ["TELLER"], updatedAt: `${date}T10:00:00Z`
  });
  render(datedPage(date));

  expect(await screen.findByRole("list", { name: "Submitted guesses" })).toBeInTheDocument();
  act(() => {
    vi.setSystemTime(new Date(2026, 11, 9, 12));
    window.dispatchEvent(new Event("focus"));
  });
  expect(screen.getByRole("list", { name: "Submitted guesses" })).toBeInTheDocument();
  const user = userEvent.setup();
  await user.keyboard("letter{Enter}");
  await waitFor(() => expect(server.saved.get(`player:${date}`)?.guesses).toEqual(["TELLER", "LETTER"]));
  expect(server.puzzleRequests.every((requested) => requested === date)).toBe(true);
});

it("redirects non-Pro players before requesting a past release", () => {
  vi.setSystemTime(new Date(2026, 11, 8, 12));
  server.isPro = false;
  render(datedPage("2026-12-07"));

  expect(screen.getByText("/decifr/2026-12-07")).toBeInTheDocument();
  expect(server.puzzleRequests).toEqual([]);
});

it("keeps the dated current release free for guests", async () => {
  server.account = undefined;
  render(datedPage("2026-12-07"));
  expect(await screen.findByRole("group", { name: "Current guess, empty" })).toBeInTheDocument();
});

it.each([
  ["2026-12-08", "This Decifr has not been released yet."],
  ["2026-02-31", "Invalid Decifr date."]
])("blocks unavailable dated routes without fetching a puzzle (%s)", (date, message) => {
  render(datedPage(date));
  expect(screen.getByText(message)).toBeInTheDocument();
  expect(server.puzzleRequests).toEqual([]);
});

it("offers the next Daily Intervls game in today's Decifr completion sheet", async () => {
  const date = "2026-12-07";
  server.saved.set(`player:${date}`, {
    schemaVersion: 1, date, guesses: ["LETTER"], updatedAt: `${date}T10:00:00Z`
  });
  render(page());
  const completion = await screen.findByRole("dialog", { name: "Solved!" });
  expect(within(completion).getByText("PUZZLE #1")).toBeInTheDocument();
  expect(within(completion).getByText("Solved in 1 guess")).toBeInTheDocument();
  expect(within(completion).getByRole("button", { name: "Share result" })).toBeInTheDocument();
  expect(within(completion).getByRole("link", { name: "Play Backword" })).toHaveAttribute("href", "/backword");
});

it("reveals a failed Decifr answer and offers result sharing", async () => {
  const user = userEvent.setup();
  const date = "2026-12-07";
  server.saved.set(`player:${date}`, {
    schemaVersion: 1, date, guesses: ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"], updatedAt: `${date}T10:00:00Z`
  });
  render(page());
  const result = within(await screen.findByRole("dialog", { name: "Not this time" }));
  expect(result.getByText("The answer was…")).toBeInTheDocument();
  const answer = result.getByRole("group", { name: "Answer: LETTER" });
  expect(answer).toHaveAttribute("data-outcome", "lost");
  expect(answer).not.toHaveClass("six-letter-row--win");
  expect(result.getByText("0 / 5 points")).toBeInTheDocument();
  expect(result.getByRole("button", { name: "Share result" })).toBeInTheDocument();
  await user.click(result.getByRole("button", { name: /back to game/i }));
  const title = screen.getByRole("heading", { name: "Decifr" });
  expect(title.nextElementSibling).toHaveTextContent("The word was LETTER.");
  expect(screen.getAllByText("The word was LETTER.")).toHaveLength(1);
});

it("scrolls the centred title and board at the page edge above the inset docked keyboard", async () => {
  const stylesheet = document.createElement("style");
  stylesheet.textContent = readFileSync("src/features/sixLetter/sixLetter.css", "utf8");
  document.head.append(stylesheet);

  try {
    render(page());
    const subtitle = await screen.findByText("Find the hidden word in six guesses");
    const title = screen.getByRole("heading", { name: "Decifr" });
    const intro = title.parentElement!;
    expect(intro).toHaveClass("game-title-spacing");
    expect(intro).toContainElement(subtitle);
    expect(getComputedStyle(intro).textAlign).toBe("center");
    expect(getComputedStyle(title).fontSize).toBe("clamp(1.5rem, 4.5vw, 2.25rem)");
    expect(getComputedStyle(subtitle).fontSize).toBe("clamp(.8125rem, 1.6vw, .875rem)");

    const draft = screen.getByRole("group", { name: "Current guess, empty" });
    const scrollArea = draft.closest(".six-letter-game-content")!;
    expect(getComputedStyle(screen.getByRole("main")).width).toBe("100%");
    expect(getComputedStyle(scrollArea).paddingInline).toBe("var(--game-content-inset)");
    expect(scrollArea).toContainElement(intro);
    expect(getComputedStyle(scrollArea).overflowY).toBe("auto");
    expect(getComputedStyle(intro).flexShrink).toBe("0");
    expect(scrollArea).not.toContainElement(screen.getByRole("group", { name: "Letter keyboard" }));
    const board = draft.closest(".six-letter-board")!;
    expect(Number(getComputedStyle(board).getPropertyValue("--six-letter-unused-opacity"))).toBe(.2);
    const playArea = draft.closest(".six-letter-play-area")!;
    expect(getComputedStyle(playArea).width).toBe("min(96%, 22rem)");
    expect(getComputedStyle(draft.children[0]).fontSize).toBe("clamp(1rem, 3.2vw, 1.5rem)");
    const keyboard = within(screen.getByRole("group", { name: "Letter keyboard" }));
    expect(getComputedStyle(screen.getByRole("group", { name: "Letter keyboard" }).closest(".six-letter-controls")!).width)
      .toBe("min(calc(100% - 2 * var(--game-content-inset)), var(--bw-keyboard-max-width))");
    expect(getComputedStyle(keyboard.getByRole("button", { name: "Q" })).fontSize).toBe("clamp(.8125rem, 3.2vw, .9375rem)");
  } finally {
    stylesheet.remove();
  }
});

it("keeps six board rows through an early win and leaves unused rows faint", async () => {
  const user = userEvent.setup();
  render(page());
  const draft = await screen.findByRole("group", { name: "Current guess, empty" });
  const board = draft.closest(".six-letter-board")!;
  const rows = () => board.querySelectorAll(".six-letter-row");
  const unusedRows = () => board.querySelectorAll(".six-letter-row--unused");

  expect(rows()).toHaveLength(6);
  expect(unusedRows()).toHaveLength(5);
  for (const row of unusedRows()) {
    expect(row).toHaveAttribute("aria-hidden", "true");
    expect(row.querySelectorAll(".six-letter-cell")).toHaveLength(6);
    expect(row.querySelector("[data-active]")).toBeNull();
  }

  await user.keyboard("teller{Enter}");
  expect(rows()).toHaveLength(6);
  expect(unusedRows()).toHaveLength(4);
  expect(rows()[1]).toBe(screen.getByRole("group", { name: "Current guess, empty" }));

  await user.keyboard("letter{Enter}");
  expect(rows()).toHaveLength(6);
  expect(unusedRows()).toHaveLength(4);
  expect(rows()[1]).toHaveClass("six-letter-row--win");
  expect(board.querySelector(".six-letter-draft")).toBeNull();
});

it("shows daily rules and scores in the shared instruction sections", async () => {
  const user = userEvent.setup();
  render(page());
  await user.click(await screen.findByRole("button", { name: "Rules" }));

  const dialog = within(screen.getByRole("dialog", { name: "How to Play" }));
  for (const name of ["Six guesses to decipher today’s word", "Read the tiles", "Scoring"]) {
    expect(dialog.getByRole("heading", { name }).parentElement).toHaveClass("game-instructions__section");
  }
  expect(dialog.getByText("Enter a valid six-letter word and press Submit.")).toBeInTheDocument();
  expect(dialog.queryByText("ABC")).not.toBeInTheDocument();
  expect(dialog.getByText("C, A and N are in the right spots.")).toBeInTheDocument();
  expect(dialog.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Win in 1 or 2 guesses", "Win in 3 guesses", "Win in 4 guesses",
    "Win in 5 guesses", "Win in 6 guesses", "Loss or missed"
  ]);
  expect(dialog.getAllByRole("definition").map((definition) => definition.textContent))
    .toEqual(["5 pts", "4 pts", "3 pts", "2 pts", "1 pt", "0 pts"]);
  expect(dialog.queryByText("LETTER")).not.toBeInTheDocument();
  expect(dialog.getByRole("list", { name: "Example guess" }).closest(".six-letter-board")?.querySelectorAll(".six-letter-row")).toHaveLength(1);
});

it("uses the shared navigation and keeps the draft while the menu is open", async () => {
  const user = userEvent.setup();
  render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });

  const header = within(screen.getByRole("banner"));
  const home = header.getByRole("link", { name: "Intervls home" });
  expect(home).toHaveAttribute("href", "/");
  expect(within(home).getByRole("img", { name: "Intervls" })).toBeInTheDocument();
  expect(header.getByRole("navigation", { name: "Decifr actions" })).toContainElement(header.getByRole("button", { name: "Rules" }));
  expect(header.queryByRole("combobox", { name: "Appearance" })).not.toBeInTheDocument();
  const footer = within(screen.getByRole("contentinfo"));
  expect(footer.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  expect(footer.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");

  await user.keyboard("tell");
  await user.click(header.getByRole("button", { name: "Open game menu" }));
  const menu = screen.getByRole("dialog", { name: "Game navigation" });
  expect(within(menu).getByRole("link", { name: "Backword" })).toHaveAttribute("href", "/backword");
  expect(within(menu).getByRole("radiogroup", { name: "Theme" })).toBeInTheDocument();
  await user.keyboard("er{Backspace}{Escape}");
  expect(menu).not.toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Current guess, T E L L" })).toBeInTheDocument();
  await user.keyboard("er{Enter}");
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("1 of 6");
});

it("shows the Home card to guests and lets them finish without signing in", async () => {
  server.account = undefined;
  const card = render(<MemoryRouter><DecifrHomeCard date="2026-12-07" /></MemoryRouter>);
  expect(await screen.findByRole("link", { name: "Decifr, issue #1" })).toHaveAttribute("href", "/decifr");
  card.unmount();

  const user = userEvent.setup();
  const game = render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  const subtitle = screen.getByRole("heading", { name: "Decifr" }).nextElementSibling;
  expect(subtitle).toHaveTextContent("Find the hidden word in six guesses");
  await user.keyboard("letter{Enter}");
  expect(subtitle).toHaveTextContent("You found LETTER in 1 guess");
  expect(screen.getAllByText("You found LETTER in 1 guess")).toHaveLength(1);
  expect(game.container.querySelector(".six-letter-row--win")).toBeInTheDocument();
  expect(screen.queryByRole("dialog", { name: "Solved!" })).not.toBeInTheDocument();
  expect(server.requests).toEqual([]);
  game.unmount();

  server.online = false;
  const restored = render(page());
  expect(screen.getByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
  expect(screen.getByText("5 / 5 points")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "14 day Decifr score" })).toHaveTextContent("5/70");
  const table = screen.getByRole("table", { name: "Last 14 days" });
  expect(within(table).getAllByRole("row")).toHaveLength(15);
  expect(within(within(table).getAllByRole("row")[1]).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    expect.stringContaining("TODAYSOLVED"), "5", "1"
  ]);
  expect(restored.container.querySelector("main .six-letter-row--win")).not.toBeInTheDocument();
  expect(screen.getByText("You found LETTER in 1 guess")).toBeInTheDocument();
});

it("shows the issue number for a Decifr Home card using its existing offline puzzle cache", async () => {
  const date = "2026-12-08";
  server.online = false;
  localStorage.setItem(`intervls:deduce:v1:puzzle:${date}`, JSON.stringify({ date, answer: "PLANET" }));
  render(<MemoryRouter><DecifrHomeCard date={date} /></MemoryRouter>);

  const card = await screen.findByRole("link", { name: "Decifr, issue #2" });
  expect(within(card).getByLabelText("Issue #2")).toHaveTextContent("#2");
});

it("opens stats before completion and shows the submitted guess count", async () => {
  server.account = undefined;
  const user = userEvent.setup();
  render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  await user.keyboard("teller{Enter}");
  await user.click(screen.getByRole("button", { name: "Decifr stats" }));
  const stats = screen.getByRole("dialog", { name: "Decifr Stats" });
  expect(within(stats).getByRole("region", { name: "14 day Decifr score" })).toHaveTextContent("0/70");
  expect(stats.querySelectorAll(".bw-distribution > div")).toHaveLength(6);
  const dates = within(stats).getByRole("table", { name: "Last 14 days" });
  expect(within(within(dates).getAllByRole("row")[1]).getAllByRole("cell")[2]).toHaveTextContent("1");
  await user.click(within(stats).getByRole("button", { name: "BACK TO GAME" }));
  expect(stats).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Decifr stats" })).toHaveFocus();
});

it("uses Decifr purple for the guess distribution bars and winning count", async () => {
  server.saved.set("player:2026-12-07", {
    schemaVersion: 1, date: "2026-12-07", guesses: ["LETTER"], updatedAt: "2026-12-07T08:00:00Z"
  });
  const stylesheet = document.createElement("style");
  stylesheet.textContent = readFileSync("src/features/sixLetter/sixLetter.css", "utf8");
  document.head.append(stylesheet);

  try {
    render(page());
    const results = await screen.findByRole("dialog", { name: "Solved!" });
    const distribution = results.querySelector(".bw-distribution")!;
    const rules = Array.from(stylesheet.sheet!.cssRules).filter(rule => rule instanceof CSSStyleRule);
    for (const [selector, property] of [
      ["div:not(.is-highlighted) .bw-distribution-track span", "background"],
      [".is-highlighted .bw-distribution-track span", "background"],
      [".is-highlighted strong", "color"]
    ]) {
      const element = distribution.querySelector(selector)!;
      const matchingRules = rules.filter(rule => element.matches(rule.selectorText));
      expect(matchingRules.map(rule => rule.style.getPropertyValue(property)).filter(Boolean).at(-1))
        .toContain("var(--six-letter-right)");
    }
  } finally {
    stylesheet.remove();
  }
});

it("reports when the daily schedule has no puzzle", async () => {
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  render(page());
  const menu = screen.getByRole("button", { name: "Open game menu" });
  expect(screen.getByRole("status")).toHaveTextContent("Loading today’s puzzle…");
  expect(await screen.findByText("Today’s puzzle is unavailable.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Open game menu" })).toBe(menu);
  expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Letter keyboard" })).toBeNull();
});

it("restores a completion from another device and offers one daily attempt", async () => {
  const user = userEvent.setup();
  server.saved.set("player:2026-12-07", {
    schemaVersion: 1, date: "2026-12-07", guesses: ["TELLER", "LETTER"], updatedAt: "2026-12-07T08:00:00Z"
  });
  render(page());
  const results = within(await screen.findByRole("dialog", { name: "Solved!" }));
  const answer = results.getByRole("group", { name: "Answer: LETTER" });
  expect(answer).toHaveAttribute("data-outcome", "won");
  const cells = Array.from(answer.querySelectorAll("span"));
  expect(cells.map((cell) => cell.textContent)).toEqual(["L", "E", "T", "T", "E", "R"]);
  expect(answer).toHaveClass("six-letter-row--win");
  expect(cells.map((cell) => cell.style.animationDelay)).toEqual(["0ms", "110ms", "220ms", "330ms", "440ms", "550ms"]);
  expect(results.getByText("Solved in 2 guesses")).toBeInTheDocument();
  expect(results.getByText("NEXT DECIFR IN")).toBeInTheDocument();
  expect(results.getByText("12:00:00")).toBeInTheDocument();
  expect(results.getByRole("table", { name: "Last 14 days" })).toBeInTheDocument();
  expect(results.queryByRole("list", { name: "Submitted guesses" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next puzzle" })).toBeNull();
  await user.click(results.getByRole("button", { name: /back to game/i }));
  expect(screen.getByRole("heading", { name: "Decifr" }).nextElementSibling)
    .toHaveTextContent("You found LETTER in 2 guesses");
  expect(within(screen.getByRole("list", { name: "Submitted guesses" })).getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "L, Right place" })).toBeDisabled();
  expect(server.requests).toEqual([]);
});

it("resumes an offline round after reload and uploads it once tomorrow is opened", async () => {
  const user = userEvent.setup();
  const active = render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  server.online = false;
  await user.keyboard("teller{Enter}");
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("1 of 6");
  expect(server.requests).toEqual([]);
  active.unmount();

  render(page());
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("1 of 6");
  vi.setSystemTime(new Date(2026, 11, 8, 0, 1));
  server.online = true;
  act(() => { window.dispatchEvent(new Event("focus")); });
  await waitFor(() => expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("0 of 6"));
  await waitFor(() => expect(server.saved.get("player:2026-12-07")?.guesses).toEqual(["TELLER"]));
  await user.keyboard("planet{Enter}");
  expect(screen.getByText("You found PLANET in 1 guess")).toBeInTheDocument();
  expect(server.requests).toEqual(["player:2026-12-07", "player:2026-12-08"]);
});

it("restores an offline save written before the rename", async () => {
  const date = "2026-12-07";
  server.online = false;
  localStorage.setItem(`intervls:deduce:v1:puzzle:${date}`, JSON.stringify({ date, answer: "LETTER" }));
  localStorage.setItem(`intervls:deduce:v1:player:progress:${date}`, JSON.stringify({
    pending: true,
    progress: { schemaVersion: 1, date, guesses: ["TELLER"], updatedAt: `${date}T08:00:00Z` }
  }));

  render(page());

  expect(await screen.findByRole("heading", { name: "Decifr" })).toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("1 of 6");
});

it("reuses the public puzzle without showing another account’s guesses", async () => {
  const user = userEvent.setup();
  const active = render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  await user.keyboard("teller{Enter}");
  server.account = "different-account";
  server.online = false;
  active.rerender(page());
  expect(screen.getByRole("group", { name: "Letter keyboard" })).toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Guesses used" })).toHaveTextContent("0 of 6");
  expect(screen.queryByRole("list", { name: "Submitted guesses" })).toBeNull();
});


it("opens rules once on first entry, then points to info and remembers dismissal across accounts and dates", async () => {
  localStorage.removeItem("intervls:decifr:instructionsSeen");
  localStorage.removeItem("intervls:decifr:infoTipSeen");
  const user = userEvent.setup();
  const first = render(page());
  const rules = await screen.findByRole("dialog", { name: "How to Play" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.keyboard("letter{Enter}");
  expect(server.requests).toEqual([]);
  await user.click(within(rules).getByRole("button", { name: "Close How to Play" }));
  expect(screen.getByRole("tooltip")).toHaveTextContent("Tap here anytime for the rules and scoring.");
  expect(screen.getByRole("button", { name: "Rules" })).toHaveAttribute("aria-describedby", "decifr-info-tip");
  expect(screen.getByRole("button", { name: "Rules" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Close tooltip" }));
  first.unmount();

  server.account = "another-player";
  vi.setSystemTime(new Date(2026, 11, 8, 12));
  render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Rules" }));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

it.each(["Escape", "backdrop"])("remembers first-use rules dismissed with %s and hides the tip behind the menu", async (method) => {
  localStorage.removeItem("intervls:decifr:instructionsSeen");
  localStorage.removeItem("intervls:decifr:infoTipSeen");
  const user = userEvent.setup();
  const first = render(page());
  await screen.findByRole("dialog", { name: "How to Play" });
  if (method === "Escape") await user.keyboard("{Escape}");
  else fireEvent.click(screen.getByRole("dialog", { name: "How to Play" }).parentElement!);
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  // A keyboard-triggered menu must also hide the hint, without relying on pointer dismissal.
  fireEvent.click(screen.getByRole("button", { name: "Open game menu" }));
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
  first.unmount();
  render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  expect(screen.queryByRole("dialog", { name: "How to Play" })).not.toBeInTheDocument();
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
});


it("waits for an available puzzle and retries rules when the first visit was interrupted", async () => {
  localStorage.removeItem("intervls:decifr:instructionsSeen");
  localStorage.removeItem("intervls:decifr:infoTipSeen");
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  const unavailable = render(page());
  await screen.findByText("Today’s puzzle is unavailable.");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(localStorage.getItem("intervls:decifr:instructionsSeen")).toBeNull();
  unavailable.unmount();
  vi.setSystemTime(new Date(2026, 11, 7, 12));
  const interrupted = render(page());
  await screen.findByRole("dialog", { name: "How to Play" });
  interrupted.unmount();
  render(page());
  expect(await screen.findByRole("dialog", { name: "How to Play" })).toBeInTheDocument();
});

it("defers the info hint until a restored completion dialog closes", async () => {
  localStorage.removeItem("intervls:decifr:instructionsSeen");
  localStorage.removeItem("intervls:decifr:infoTipSeen");
  server.saved.set("player:2026-12-07", {
    schemaVersion: 1, date: "2026-12-07", guesses: ["LETTER"], updatedAt: "2026-12-07T08:00:00Z"
  });
  const user = userEvent.setup();
  render(page());
  await screen.findByRole("dialog", { name: "How to Play" });
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  await user.keyboard("{Escape}");
  const completion = await screen.findByRole("dialog", { name: "Solved!" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  await user.click(within(completion).getByRole("button", { name: /back to game/i }));
  expect(screen.getByRole("tooltip")).toBeInTheDocument();
});
