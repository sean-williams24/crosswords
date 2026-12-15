import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import SixLetterPlaytestPage from "./SixLetterPlaytestPage";

function openPlaytest() {
  render(<MemoryRouter><SixLetterPlaytestPage /></MemoryRouter>);
  return userEvent.setup();
}

function expectGuessesUsed(used: number) {
  const counter = screen.getByRole("status", { name: "Guesses used" });
  expect(counter).toHaveTextContent(`${used} of 6 guesses used`);
  expect(counter.querySelectorAll("span[aria-hidden='true']")).toHaveLength(6);
  expect(counter.querySelectorAll(".is-used")).toHaveLength(used);
}

it("shows a practice example in How to Play and preserves the draft while it is open", async () => {
  const user = openPlaytest();
  const rules = screen.getByRole("button", { name: "Rules" });
  expect(screen.queryByRole("list", { name: "Example guess" })).not.toBeInTheDocument();
  await user.keyboard("tell");
  await user.click(rules);

  const dialog = screen.getByRole("dialog", { name: "How to Play" });
  const instructions = within(dialog);
  expect(instructions.getByRole("heading", { name: "Six guesses to decipher the word" })).toBeInTheDocument();
  expect(instructions.getByText("Enter a valid six-letter word and press Submit.")).toBeInTheDocument();
  expect(instructions.queryByText("ABC")).not.toBeInTheDocument();
  expect(instructions.queryByRole("heading", { name: "Scoring" })).not.toBeInTheDocument();
  const example = within(instructions.getByRole("list", { name: "Example guess" }));
  expect(example.getByText("C, Right place")).toBeInTheDocument();
  expect(example.getByText("A, Right place")).toBeInTheDocument();
  expect(instructions.getByText("C, A and N are in the right spots.")).toBeInTheDocument();
  expect(example.getByText("E, Elsewhere")).toBeInTheDocument();
  expect(example.getByText("D, Elsewhere")).toBeInTheDocument();
  expect(instructions.getByText("E and D each belong in a different spot.")).toBeInTheDocument();
  expect(instructions.queryByText(/Invalid words and guesses/)).not.toBeInTheDocument();
  expect(example.getByText("N, Right place")).toBeInTheDocument();
  expect(example.getByText("N, No remaining match")).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: "Close How to Play" })).toHaveFocus();

  await user.keyboard("er{Backspace}{Escape}");
  expect(dialog).not.toBeInTheDocument();
  expect(rules).toHaveFocus();
  expect(screen.getByRole("group", { name: "Current guess, T E L L" })).toBeInTheDocument();
  expectGuessesUsed(0);
});

it("accepts both keyboards, exposes letter feedback in text and clears it on the next puzzle", async () => {
  const user = openPlaytest();
  const subtitle = screen.getByRole("heading", { level: 1, name: "Decifr" }).nextElementSibling;
  expect(subtitle).toHaveTextContent("Find the hidden word in six guesses");
  expect(document.title).toBe("Decifr | Intervls");
  expectGuessesUsed(0);
  expect(screen.queryByText("Your guesses")).toBeNull();
  await user.keyboard("tellerr{Backspace}r{Enter}");

  expectGuessesUsed(1);
  const history = within(screen.getByRole("list", { name: "Submitted guesses" }));
  expect(history.getByText("L, Elsewhere")).toBeInTheDocument();
  expect(history.getByText("L, No remaining match")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "L, Elsewhere" })).toBeInTheDocument();

  const keyboard = within(screen.getByRole("group", { name: "Letter keyboard" }));
  for (const letter of "LETTEP") {
    await user.click(keyboard.getByRole("button", { name: new RegExp(`^${letter}(?:,|$)`) }));
  }
  await user.click(keyboard.getByRole("button", { name: "Delete letter" }));
  await user.click(keyboard.getByRole("button", { name: /^R,/ }));
  await user.click(screen.getByRole("button", { name: "Submit" }));
  expect(subtitle).toHaveTextContent("You found LETTER in 2 guesses");
  expectGuessesUsed(2);
  expect(screen.queryByRole("group", { name: /^Current guess/ })).toBeNull();

  const scrollArea = screen.getByRole("list", { name: "Submitted guesses" })
    .closest(".six-letter-game-content") as HTMLDivElement;
  expect(scrollArea).toContainElement(screen.getByRole("heading", { name: "Decifr" }));
  expect(scrollArea).toContainElement(subtitle as HTMLElement);
  expect(scrollArea).not.toContainElement(screen.getByRole("group", { name: "Letter keyboard" }));
  Object.defineProperty(scrollArea, "clientHeight", { value: 600 });
  scrollArea.scrollTop = 400;
  const results = await screen.findByRole("dialog", { name: "Solved!" }, { timeout: 2500 });
  await user.click(within(results).getByRole("button", { name: "Next puzzle" }));
  expect(subtitle).toHaveTextContent("Find the hidden word in six guesses");
  expect(scrollArea.scrollTop).toBe(0);
  expectGuessesUsed(0);
  expect(screen.queryByRole("list", { name: "Submitted guesses" })).toBeNull();
  expect(screen.getByRole("group", { name: "Current guess, empty" })).not.toHaveClass("six-letter-draft--reveal");
  expect(screen.getByRole("button", { name: "L", exact: true })).toBeEnabled();
  await user.keyboard("planet{Enter}");
  expect(screen.getByText("You found PLANET in 1 guess")).toBeInTheDocument();
  expect(within(screen.getByRole("list", { name: "Submitted guesses" })).getByRole("listitem"))
    .toHaveClass("six-letter-row--win");
});

it("flips the winning tiles side to side in sequence, pauses, then opens a dismissible, reopenable result", () => {
  const styles = readFileSync("src/features/sixLetter/sixLetter.css", "utf8");
  const keyframes = /@keyframes six-letter-win-flip\s*\{([\s\S]*?)^}/m.exec(styles)?.[1] ?? "";
  expect(Array.from(keyframes.matchAll(/rotate([XY])\(/g), ([, axis]) => axis)).toEqual(["Y", "Y"]);

  vi.useFakeTimers();
  try {
    openPlaytest();
    for (const key of [..."letter", "Enter"]) fireEvent.keyDown(window, { key });

    const winningRow = within(screen.getByRole("list", { name: "Submitted guesses" })).getByRole("listitem");
    const tileTimings = (row: Element) => Array.from(row.children, tile => (tile as HTMLElement).style.cssText);
    const boardTimings = tileTimings(winningRow);
    expect(winningRow).toHaveClass("six-letter-row--win");
    expect(Array.from(winningRow.children, (tile) => (tile as HTMLElement).style.animationDelay))
      .toEqual(["0ms", "110ms", "220ms", "330ms", "440ms", "550ms"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1129); });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });

    const dialog = screen.getByRole("dialog", { name: "Solved!" });
    const results = within(dialog);
    const answer = results.getByRole("group", { name: "Answer: LETTER" });
    expect(answer).toHaveClass("six-letter-row--win");
    expect(tileTimings(answer)).toEqual(boardTimings);
    expect(results.getByRole("button", { name: /home/i })).toHaveFocus();
    expect(winningRow).not.toHaveClass("six-letter-row--win");
    expect(screen.getByRole("main")).toHaveAttribute("inert");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(dialog).not.toBeInTheDocument();
    const stats = screen.getByRole("button", { name: "Decifr stats" });
    expect(stats).toHaveFocus();
    fireEvent.click(stats);
    expect(screen.getByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(winningRow).not.toHaveClass("six-letter-row--win");
  } finally {
    vi.useRealTimers();
  }
});

it("opens a fresh result immediately with reduced motion", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }));
  try {
    const user = openPlaytest();
    await user.keyboard("letter{Enter}");
    expect(screen.getByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
    expect(document.querySelector("main .six-letter-row--win")).not.toBeInTheDocument();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("waits for Rules to close if it is opened during the winning reveal", () => {
  vi.useFakeTimers();
  try {
    openPlaytest();
    for (const key of [..."letter", "Enter"]) fireEvent.keyDown(window, { key });
    fireEvent.click(screen.getByRole("button", { name: "Rules" }));

    const rules = screen.getByRole("dialog", { name: "How to Play" });
    act(() => { vi.advanceTimersByTime(1200); });
    expect(screen.getAllByRole("dialog")).toEqual([rules]);
    fireEvent.click(within(rules).getByRole("button", { name: "Close How to Play" }));
    expect(screen.getByRole("dialog", { name: "Solved!" })).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

it("brightens the next row after an accepted guess and keeps the current row on rejection", async () => {
  const user = openPlaytest();
  const initialRow = screen.getByRole("group", { name: "Current guess, empty" });
  expect(initialRow.children).toHaveLength(6);
  expect(initialRow).not.toHaveClass("six-letter-draft--reveal");
  expect(initialRow.closest(".six-letter-board")?.querySelectorAll(".six-letter-row--unused")).toHaveLength(5);
  expect(screen.queryByRole("list", { name: "Submitted guesses" })).toBeNull();

  await user.keyboard("teller{Enter}");
  const revealedRow = screen.getByRole("group", { name: "Current guess, empty" });
  expect(revealedRow).not.toBe(initialRow);
  expect(revealedRow).toHaveClass("six-letter-draft--reveal");
  expect(revealedRow.closest(".six-letter-board")?.querySelectorAll(".six-letter-row--unused")).toHaveLength(4);
  expect([...revealedRow.children].map((cell) => (cell as HTMLElement).style.animationDelay)).toEqual(
    ["0ms", "40ms", "80ms", "120ms", "160ms", "200ms"]
  );
  const guesses = screen.getByRole("list", { name: "Submitted guesses" });
  expect(within(guesses).getAllByRole("listitem")).toHaveLength(1);
  expect([...guesses.firstElementChild!.children].map((cell) => cell.getAttribute("data-feedback"))).toEqual(
    ["elsewhere", "rightPlace", "elsewhere", "noMatch", "rightPlace", "rightPlace"]
  );

  await user.keyboard("teller{Enter}");
  expect(screen.getByRole("alert")).toHaveTextContent("You’ve already tried that word.");
  expectGuessesUsed(1);
  expect(screen.getByRole("group", { name: "Current guess, T E L L E R" })).toBe(revealedRow);
  expect(within(guesses).getAllByRole("listitem")).toHaveLength(1);
});

it("uses the standard keyboard and gives its keys the same feedback states as the cells", async () => {
  const user = openPlaytest();
  await user.keyboard("teller{Enter}stream{Enter}");

  const keyboardGroup = screen.getByRole("group", { name: "Letter keyboard" });
  expect(keyboardGroup).toHaveClass("bw-keyboard");
  expect(keyboardGroup.parentElement).toHaveClass("bw-game-controls");
  const keyboard = within(keyboardGroup);
  for (const [label, status] of [
    ["E, Right place", "rightPlace"],
    ["L, Elsewhere", "elsewhere"],
    ["S, No remaining match", "noMatch"]
  ]) {
    const button = keyboard.getByRole("button", { name: label });
    expect(button).toHaveClass("bw-key");
    expect(button).toHaveAttribute("data-feedback", status);
    expect(button.textContent).toBe(label[0]);
  }
  expect(keyboard.getByRole("button", { name: "Q" })).not.toHaveAttribute("data-feedback");
  expect(screen.queryByText(/✓|↪|–/)).not.toBeInTheDocument();
});

it("rejects a short physical submission and reveals the answer after six misses", async () => {
  const user = openPlaytest();
  await user.keyboard("let{Enter}");
  expect(screen.getByRole("alert")).toHaveTextContent("Enter six letters.");
  expectGuessesUsed(0);

  await user.keyboard("{Backspace}{Backspace}{Backspace}");
  for (const word of ["PEOPLE", "SHOULD", "BEFORE", "AROUND", "SCHOOL", "FAMILY"]) {
    await user.keyboard(`${word}{Enter}`);
  }
  expect(screen.getByText("The word was LETTER.")).toBeInTheDocument();
  expectGuessesUsed(6);
  const results = within(screen.getByRole("dialog", { name: "Not this time" }));
  expect(results.getByRole("group", { name: "Answer: LETTER" })).toBeInTheDocument();
  expect(within(results.getByRole("list", { name: "Submitted guesses" })).getAllByRole("listitem")).toHaveLength(6);
  expect(screen.queryByRole("group", { name: /^Current guess/ })).toBeNull();
  expect(results.getByRole("button", { name: "Next puzzle" })).toBeEnabled();
});
