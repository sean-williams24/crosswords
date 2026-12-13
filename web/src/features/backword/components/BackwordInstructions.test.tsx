import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SixLetterInstructions } from "../../sixLetter/SixLetterInstructions";
import { BackwordInstructions } from "./BackwordInstructions";

const props = { mode: "easy" as const, onClose: vi.fn(), onModeChange: vi.fn(), showsRulesUpdate: false };

describe("Backword instruction sections", () => {
  it("uses Decifr's dialog layout with Backword's own examples and scoring", () => {
    const view = render(<SixLetterInstructions isPractice={false} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toHaveClass("game-instructions-dialog");
    view.unmount();
    render(<BackwordInstructions {...props} />);
    const dialog = screen.getByRole("dialog", { name: "How to Play" });
    expect(dialog).toHaveClass("game-instructions-dialog", "bw-instructions");
    expect(within(dialog).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Guess the six-letter word in five tries", "Lock in the letters", "Bonus letters", "Scoring"
    ]);
    const locked = screen.getByRole("heading", { name: "Lock in the letters" }).closest("section")!;
    expect(locked.querySelectorAll(".is-correct")).toHaveLength(2);
    const bonus = screen.getByRole("heading", { name: "Bonus letters" }).closest("section")!;
    expect(bonus).toHaveTextContent("Wrong guess 3 adds E for free");
    expect(bonus).toHaveTextContent("Wrong guess 4 adds L for free");
    const scoring = screen.getByRole("heading", { name: "Scoring" }).closest("section")!;
    expect(Array.from(scoring.querySelectorAll("dd"), (row) => row.textContent)).toEqual(["5 pts", "4 pts", "3 pts", "2 pts", "1 pt", "0 pts"]);
    expect(scoring).toHaveTextContent("rolling 14-day rating");
  });

  it.each(["easy", "normal"] as const)("explains misplaced letters beneath the locked-letter rule in %s mode", (mode) => {
    render(<BackwordInstructions {...props} mode={mode} />);
    const rule = screen.getByText("Get a letter in the right spot and it stays locked in");
    expect(rule.nextElementSibling).toHaveTextContent("Letters in the wrong position aren’t highlighted, even if they’re in the answer.");
    expect(rule.nextElementSibling?.nextElementSibling).toHaveClass("bw-reveal-example");
  });

  it("keeps mode changes interactive and hides free-letter examples in Hard Mode", async () => {
    const onModeChange = vi.fn();
    const view = render(<BackwordInstructions {...props} onModeChange={onModeChange} />);
    await userEvent.click(screen.getByRole("switch", { name: "Hard Mode" }));
    expect(onModeChange).toHaveBeenCalledWith("normal");
    view.rerender(<BackwordInstructions {...props} mode="normal" onModeChange={onModeChange} />);
    expect(screen.getByRole("switch", { name: "Hard Mode" })).toBeChecked();
    expect(screen.queryByText(/Wrong guess 3/)).not.toBeInTheDocument();
    expect(screen.getByText(/No free letters given/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Scoring" })).toBeInTheDocument();
  });

  it("preserves the returning-player notice and close action", async () => {
    const onClose = vi.fn();
    render(<BackwordInstructions {...props} showsRulesUpdate onClose={onClose} />);
    expect(screen.getByRole("heading", { name: /Rules Updated/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close How to Play" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
