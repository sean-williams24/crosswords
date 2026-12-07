import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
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

it("shows the colour key only in How to Play and preserves the draft while it is open", async () => {
  const user = openPlaytest();
  const rules = screen.getByRole("button", { name: "Rules" });
  expect(screen.queryByRole("list", { name: "Feedback guide" })).not.toBeInTheDocument();
  await user.keyboard("tell");
  await user.click(rules);

  const dialog = screen.getByRole("dialog", { name: "How to Play" });
  const guide = within(dialog).getByRole("list", { name: "Feedback guide" });
  expect(within(guide).getAllByRole("listitem").map((item) => item.querySelector("[data-feedback]")?.getAttribute("data-feedback")))
    .toEqual(["rightPlace", "elsewhere", "noMatch"]);
  expect(within(dialog).getByRole("button", { name: "Close How to Play" })).toHaveFocus();

  await user.keyboard("er{Backspace}{Escape}");
  expect(dialog).not.toBeInTheDocument();
  expect(rules).toHaveFocus();
  expect(screen.getByRole("group", { name: "Current guess, T E L L" })).toBeInTheDocument();
  expectGuessesUsed(0);
});

it("accepts both keyboards, exposes letter feedback in text and clears it on the next puzzle", async () => {
  const user = openPlaytest();
  expect(screen.getByRole("heading", { level: 1, name: "Sixfold" })).toBeInTheDocument();
  expect(document.title).toBe("Sixfold | Intervls");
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
  expect(screen.getByText("You found LETTER in 2 guesses.")).toBeInTheDocument();
  expectGuessesUsed(2);
  expect(screen.queryByRole("group", { name: /^Current guess/ })).toBeNull();

  const scrollArea = screen.getByRole("list", { name: "Submitted guesses" })
    .closest(".six-letter-game-content") as HTMLDivElement;
  scrollArea.scrollTop = -400;
  await user.click(screen.getByRole("button", { name: "Next puzzle" }));
  expect(scrollArea.scrollTop).toBe(0);
  expectGuessesUsed(0);
  expect(screen.queryByRole("list", { name: "Submitted guesses" })).toBeNull();
  expect(screen.getByRole("group", { name: "Current guess, empty" })).not.toHaveClass("six-letter-draft--reveal");
  expect(screen.getByRole("button", { name: "L", exact: true })).toBeEnabled();
  await user.keyboard("planet{Enter}");
  expect(screen.getByText("You found PLANET in 1 guess.")).toBeInTheDocument();
});

it("adds one staggered row after an accepted guess and keeps the current row on rejection", async () => {
  const user = openPlaytest();
  const initialRow = screen.getByRole("group", { name: "Current guess, empty" });
  const scrollArea = initialRow.closest(".six-letter-game-content") as HTMLDivElement;
  scrollArea.scrollTop = -80;
  expect(initialRow.children).toHaveLength(6);
  expect(initialRow).not.toHaveClass("six-letter-draft--reveal");
  expect(screen.queryByRole("list", { name: "Submitted guesses" })).toBeNull();

  await user.keyboard("teller{Enter}");
  const revealedRow = screen.getByRole("group", { name: "Current guess, empty" });
  expect(scrollArea.scrollTop).toBe(0);
  expect(revealedRow).not.toBe(initialRow);
  expect(revealedRow).toHaveClass("six-letter-draft--reveal");
  expect([...revealedRow.children].map((cell) => (cell as HTMLElement).style.animationDelay)).toEqual(
    ["0ms", "40ms", "80ms", "120ms", "160ms", "200ms"]
  );
  const guesses = screen.getByRole("list", { name: "Submitted guesses" });
  expect(within(guesses).getAllByRole("listitem")).toHaveLength(1);
  expect([...guesses.firstElementChild!.children].map((cell) => cell.getAttribute("data-feedback"))).toEqual(
    ["elsewhere", "rightPlace", "elsewhere", "noMatch", "rightPlace", "rightPlace"]
  );

  scrollArea.scrollTop = -80;
  await user.keyboard("teller{Enter}");
  expect(scrollArea.scrollTop).toBe(-80);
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
  expect(within(screen.getByRole("list", { name: "Submitted guesses" })).getAllByRole("listitem")).toHaveLength(6);
  expect(screen.queryByRole("group", { name: /^Current guess/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Next puzzle" })).toHaveFocus();
});
