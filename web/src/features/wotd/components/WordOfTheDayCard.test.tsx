import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "postcss";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WordOfTheDayCard } from "./WordOfTheDayCard";
import type { WordOfTheDayRepository } from "../repository";

const word = {
  id: "verbose",
  date: "2026-08-05",
  word: "Verbose",
  pronunciation: "ver-BOHS",
  partOfSpeech: "adjective",
  definition: "Using more words than are needed.",
  etymology: "From Latin verbosus, meaning full of words.",
  synonyms: ["wordy", "long-winded", "loquacious"],
  exampleSentence: "His verbose lecture left the audience confused."
};

function repositoryFor(result: Promise<typeof word>): WordOfTheDayRepository {
  return { getByDate: () => result };
}

describe("WordOfTheDayCard", () => {
  it("keeps the definition background and rounded corners without a shadow", () => {
    const styles = parse(readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8"));
    const declarations: Record<string, string> = {};
    styles.walkRules(".wotd-detail__definition", (rule) => {
      rule.walkDecls((declaration) => {
        declarations[declaration.prop] = declaration.value;
      });
    });

    expect(declarations["background"]).toBe("var(--app-surface-raised)");
    expect(declarations["border-radius"]).toBe("18px");
    expect(declarations["box-shadow"] ?? "none").toBe("none");
  });

  it.each([
    "Backword/Views/WOTDDetailView.swift",
    "Backword/Views/HomeScreen/HomeWordOfTheDayView.swift"
  ])("keeps the native WOTD surface shadow-free in %s", (path) => {
    const source = readFileSync(resolve(process.cwd(), "..", path), "utf8");

    expect(source).toContain(".background(Color.appBackground)");
    expect(source).toContain("cornerRadius: AppLayout.cardCornerRadius");
    expect(source).not.toMatch(/\.shadow\s*\(/);
  });

  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
    });
  });

  it("reveals and hides the mobile detail drawer", async () => {
    const user = userEvent.setup();
    render(<WordOfTheDayCard date="2026-08-05" repository={repositoryFor(Promise.resolve(word))} />);

    const toggle = await screen.findByRole("button", { name: /Word of the Day Verbose/i });
    const drawer = document.getElementById("wotd-details-verbose");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(drawer).toHaveAttribute("aria-hidden", "true");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(drawer).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByText("Using more words than are needed.")).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(drawer).toHaveAttribute("aria-hidden", "true");
  });

  it("exposes all details immediately at the start of the three-column layout", async () => {
    const matchMedia = vi.fn((query: string) => ({
      matches: query === "(min-width: 681px)", addEventListener: () => {}, removeEventListener: () => {}
    }));
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: matchMedia
    });
    render(<WordOfTheDayCard date="2026-08-05" repository={repositoryFor(Promise.resolve(word))} />);

    await screen.findByText("From Latin verbosus, meaning full of words.");
    expect(matchMedia).toHaveBeenCalledWith("(min-width: 681px)");
    expect(document.getElementById("wotd-details-verbose")).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByText(word.pronunciation)).toBeInTheDocument();
    expect(screen.getByText("Adjective: a describing word that modifies a noun.")).toBeInTheDocument();
  });

  it.each(["animated", "reduced motion", "unsupported"] as const)("toggles the wide Home card with %s", async (mode) => {
    const user = userEvent.setup();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.startsWith("(min-width:") || (query === "(prefers-reduced-motion: reduce)" && mode === "reduced motion"),
      addEventListener: () => {},
      removeEventListener: () => {}
    }));
    const startTransition = vi.fn((update: () => void) => update());
    Object.defineProperty(document, "startViewTransition", {
      configurable: true, value: mode === "unsupported" ? undefined : startTransition
    });
    try {
      render(<WordOfTheDayCard date="2026-08-05" repository={repositoryFor(Promise.resolve(word))} />);

      const card = await screen.findByRole("region", { name: "Word of the Day" });
      const expand = within(card).getByRole("button", { name: "Expand Word of the Day" });
      const moreDetails = document.getElementById(expand.getAttribute("aria-controls")!);
      const headword = within(card).getByRole("heading", { name: word.word });
      expect(headword.nextElementSibling).toHaveTextContent(word.partOfSpeech);
      expect(within(card).queryByText(word.pronunciation)).not.toBeInTheDocument();
      expect(within(card).getAllByRole("button")).toEqual([expand]);
      expect(expand).toBeEmptyDOMElement();
      expect(within(card).getByRole("region", { name: "DEFINITION" })).toHaveTextContent(word.definition);
      expect(expand).toHaveAttribute("aria-expanded", "false");
      expect(moreDetails).toHaveAttribute("aria-hidden", "true");
      expect(within(card).queryByRole("region", { name: "EXAMPLE" })).not.toBeInTheDocument();

      await user.click(expand);
      const collapse = within(card).getByRole("button", { name: "Collapse Word of the Day" });
      expect(collapse).toBe(expand);
      expect(card).toHaveClass("wotd-widget--wide-expanded");
      expect(collapse).toHaveAttribute("aria-expanded", "true");
      expect(collapse).toHaveFocus();
      expect(moreDetails).toHaveAttribute("aria-hidden", "false");
      expect(within(card).getByText(word.pronunciation)).toBeInTheDocument();
      expect(within(card).getByRole("region", { name: "EXAMPLE" })).toHaveTextContent(word.exampleSentence);
      expect(within(card).getByRole("region", { name: "SYNONYMS" })).toHaveTextContent("wordy");
      expect(within(card).getByRole("region", { name: "ETYMOLOGY" })).toHaveTextContent(word.etymology);

      await user.keyboard("{Enter}");
      expect(within(card).getByRole("button", { name: "Expand Word of the Day" })).toHaveAttribute("aria-expanded", "false");
      expect(card).not.toHaveClass("wotd-widget--wide-expanded");
      expect(moreDetails).toHaveAttribute("aria-hidden", "true");
      expect(startTransition).toHaveBeenCalledTimes(mode === "animated" ? 2 : 0);
    } finally {
      Reflect.deleteProperty(document, "startViewTransition");
      vi.unstubAllGlobals();
    }
  });

  it("does not render when today's row is unavailable", async () => {
    const onLoadStateChange = vi.fn();
    render(
      <WordOfTheDayCard
        date="2026-08-05"
        onLoadStateChange={onLoadStateChange}
        repository={{ getByDate: () => Promise.reject(new Error("missing")) }}
      />
    );

    expect(onLoadStateChange).toHaveBeenCalledWith("loading");

    await waitFor(() => {
      expect(screen.queryByLabelText("Word of the Day")).not.toBeInTheDocument();
      expect(onLoadStateChange).toHaveBeenLastCalledWith("unavailable");
    });
  });

  it("reports completion after loading a valid row", async () => {
    const onLoadStateChange = vi.fn();
    render(
      <WordOfTheDayCard
        date="2026-08-05"
        onLoadStateChange={onLoadStateChange}
        repository={repositoryFor(Promise.resolve(word))}
      />
    );

    await screen.findByRole("button", { name: /Word of the Day Verbose/i });
    expect(onLoadStateChange).toHaveBeenNthCalledWith(1, "loading");
    expect(onLoadStateChange).toHaveBeenLastCalledWith("loaded");
  });
});
