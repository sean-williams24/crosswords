import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reviewAnagramPuzzle, startProgress } from "../features/anagram/engine";
import { createAnagramStorage } from "../features/anagram/storage";
import { localDateString } from "../features/backword/date";
import { createBackwordStorage } from "../features/backword/storage";
import { emptyProgress as emptyCrosswordProgress } from "../features/crossword/engine";
import { createCrosswordStorage } from "../features/crossword/storage";
import { dailyAttemptStorageKey } from "../features/home/dailyChallenge";
import { emptyProgress as emptyMidwordProgress } from "../features/midword/engine";
import { createMidwordStorage } from "../features/midword/storage";
import type { PuzzleShareResult } from "../features/share/puzzleResult";
import { saveDecifrProgress } from "../features/sixLetter/daily";
import { GameCompletionControls } from "./GameCompletionControls";

const auth = vi.hoisted(() => ({ user: { id: "player" }, entitlement: { isPro: false } }));
vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("../features/home/useHomeGameIssueNumbers", () => ({
  useHomeGameIssueNumbers: () => ({ backword: 1, crossword: 1, anagram: 1, midword: 1 })
}));
vi.mock("../features/share/PuzzleResultShare", () => ({
  PuzzleResultShare: () => <button type="button">Share result</button>
}));

const today = localDateString();
const shareResult = {} as PuzzleShareResult;

function renderControls(date: string | undefined, onClose = vi.fn()) {
  render(<MemoryRouter initialEntries={["/", "/midword"]}><Routes>
    <Route path="/" element={<p>Home destination</p>} />
    <Route path="/midword" element={<GameCompletionControls dailyReleaseDate={date} game="midword" onClose={onClose} result={shareResult}>
      <p>NEXT MIDWORD IN</p>
    </GameCompletionControls>} />
    <Route path="/backword" element={<BackwordDestination />} />
    <Route path="/decifr" element={<p>Decifr destination</p>} />
    <Route path="/archive" element={<p>Archive destination</p>} />
    <Route path="/weekly-crossword" element={<p>Pro Crossword destination</p>} />
    <Route path="/pro" element={<p>Pro paywall</p>} />
  </Routes></MemoryRouter>);
  return onClose;
}

function BackwordDestination() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)} type="button">Back from Backword</button>;
}

describe("game completion controls", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    auth.entitlement.isPro = false;
  });

  it("puts the next daily game between Share and the countdown and replaces the previous game in history", () => {
    const onClose = renderControls(today);
    const share = screen.getByRole("button", { name: "Share result" });
    const nextGame = screen.getByRole("link", { name: "Play Backword" });
    const countdown = screen.getByText("NEXT MIDWORD IN");
    expect(share.compareDocumentPosition(nextGame) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nextGame.compareDocumentPosition(countdown) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nextGame).toHaveTextContent("Play now");

    fireEvent.click(nextGame);
    expect(onClose).toHaveBeenCalledOnce();
    expect(JSON.parse(sessionStorage.getItem(dailyAttemptStorageKey)!))
      .toMatchObject({ context: `player:${today}`, game: "backword", wasFinished: false });
    fireEvent.click(screen.getByRole("button", { name: "Back from Backword" }));
    expect(screen.getByText("Home destination")).toBeInTheDocument();
  });

  it.each([false, true])("shows the last finisher both destinations (Pro %s)", isPro => {
    auth.entitlement.isPro = isPro;
    const completedAt = new Date().toISOString();
    const scope = { userId: auth.user.id };
    const backword = createBackwordStorage(localStorage, scope);
    backword.saveProgress({ ...backword.loadProgress(today), completedAt, outcome: "failed" });
    createCrosswordStorage(localStorage, scope).saveProgress({
      ...emptyCrosswordProgress({ id: "daily", date: today, size: 9 }),
      completedAt
    });
    createAnagramStorage(localStorage, scope).saveProgress({
      ...startProgress(reviewAnagramPuzzle(today)), completedAt, outcome: "gave_up"
    });
    createMidwordStorage(localStorage, scope).saveProgress({
      ...emptyMidwordProgress(today), completedAt: new Date(Date.parse(completedAt) + 1).toISOString(), outcome: "failed"
    });
    localStorage.setItem(`intervls:deduce:v1:puzzle:${today}`, JSON.stringify({ date: today, answer: "LETTER" }));
    saveDecifrProgress(auth.user.id, today, ["LETTER"]);

    const onClose = renderControls(today);
    const archive = screen.getByRole("link", { name: "Archive" });
    const proCrossword = screen.getByRole("link", { name: "Play Pro Crossword" });
    expect(archive).toHaveAccessibleDescription("Play past puzzles for all 6 games");
    expect(archive).toHaveAttribute("href", isPro ? "/archive" : "/pro?return_to=%2Farchive");
    expect(proCrossword).toHaveAttribute("href", isPro ? "/weekly-crossword" : "/pro?return_to=%2Fweekly-crossword");
    expect(archive.compareDocumentPosition(proCrossword) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(proCrossword.compareDocumentPosition(screen.getByText("NEXT MIDWORD IN")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(proCrossword);
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByText(isPro ? "Pro Crossword destination" : "Pro paywall")).toBeInTheDocument();
  });

  it("offers Decifr after Midword when today's Decifr is available and unfinished", () => {
    localStorage.setItem(`intervls:deduce:v1:puzzle:${today}`, JSON.stringify({ date: today, answer: "LETTER" }));
    const onClose = renderControls(today);
    fireEvent.click(screen.getByRole("link", { name: "Play Decifr" }));
    expect(screen.getByText("Decifr destination")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
    expect(JSON.parse(sessionStorage.getItem(dailyAttemptStorageKey)!))
      .toMatchObject({ context: `player:${today}`, game: "decifr", wasFinished: false });
  });

  it.each([undefined, "2000-01-01"])("keeps sharing and the countdown without navigation for release %s", date => {
    renderControls(date);
    expect(screen.getByRole("button", { name: "Share result" })).toBeInTheDocument();
    expect(screen.getByText("NEXT MIDWORD IN")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Keep playing" })).not.toBeInTheDocument();
  });
});
