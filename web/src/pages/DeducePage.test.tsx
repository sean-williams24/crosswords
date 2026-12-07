import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DeduceHomeCard } from "../features/sixLetter/DeduceHomeCard";
import type { DeduceProgress } from "../features/sixLetter/daily";
import { DeducePage } from "./DeducePage";

const server = vi.hoisted(() => ({
  account: "player" as string | undefined,
  online: true,
  saved: new Map<string, DeduceProgress>(),
  requests: [] as string[]
}));

vi.mock("../features/auth/AuthProvider", () => ({
  useAuth: () => ({ ready: true, user: server.account ? { id: server.account } : null })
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
            const answers: Record<string, string> = { "2026-12-07": "LETTER", "2026-12-08": "PLANET" };
            const answer = answers[filters.date];
            return { data: answer ? { date: filters.date, answer } : null };
          }
          const payload = server.saved.get(`${filters.user_id}:${filters.content_key}`);
          return { data: payload ? { payload } : null };
        }
      };
    },
    async rpc(_name: string, params: { p_account_id: string; p_date: string; p_guesses: string[]; p_updated_at: string }) {
      if (!server.online) return { error: new Error("offline") };
      const key = `${params.p_account_id}:${params.p_date}`;
      server.requests.push(key);
      const data = { schemaVersion: 1 as const, date: params.p_date, guesses: params.p_guesses, updatedAt: params.p_updated_at };
      server.saved.set(key, data);
      return { data };
    }
  }
}));

const page = () => <MemoryRouter><DeducePage /></MemoryRouter>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 7, 12));
  server.account = "player";
  server.online = true;
  server.saved.clear();
  server.requests.length = 0;
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows the Home card to guests and lets them finish without signing in", async () => {
  server.account = undefined;
  const card = render(<MemoryRouter><DeduceHomeCard date="2026-12-07" /></MemoryRouter>);
  expect(await screen.findByRole("link", { name: "Deduce" })).toHaveAttribute("href", "/deduce");
  card.unmount();

  const user = userEvent.setup();
  const game = render(page());
  await screen.findByRole("group", { name: "Letter keyboard" });
  await user.keyboard("letter{Enter}");
  expect(screen.getByText("You found LETTER in 1 guess.")).toBeInTheDocument();
  expect(server.requests).toEqual([]);
  game.unmount();

  server.online = false;
  render(page());
  expect(screen.getByText("You found LETTER in 1 guess.")).toBeInTheDocument();
});

it("reports when the daily schedule has no puzzle", async () => {
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  render(page());
  expect(await screen.findByText("Today’s puzzle is unavailable.")).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Letter keyboard" })).toBeNull();
});

it("restores a completion from another device and offers one daily attempt", async () => {
  server.saved.set("player:2026-12-07", {
    schemaVersion: 1, date: "2026-12-07", guesses: ["TELLER", "LETTER"], updatedAt: "2026-12-07T08:00:00Z"
  });
  render(page());
  expect(await screen.findByText("You found LETTER in 2 guesses.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next puzzle" })).toBeNull();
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
  expect(screen.getByText("You found PLANET in 1 guess.")).toBeInTheDocument();
  expect(server.requests).toEqual(["player:2026-12-07", "player:2026-12-08"]);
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
