import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { parse } from "postcss";
import { HomeGamePreview } from "./HomeGamePreview";

const styles = parse(readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8"));

function declarations(selector: string, media: string | null = null) {
  const values = new Map<string, string>();
  styles.walkRules(selector, (rule) => {
    if (media === null && rule.parent?.type !== "root") return;
    if (media !== null && (rule.parent?.type !== "atrule" || rule.parent.params !== media)) return;
    rule.walkDecls(({ prop, value }) => { values.set(prop, value); });
  });
  return values;
}

describe("HomeGamePreview sizing", () => {
  it.each(["decifr", "backword", "midword", "anagram", "crossword", "weekly"] as const)(
    "gives %s the shared panel dimensions independently of its contents",
    (game) => {
      const { container } = render(<HomeGamePreview game={game} />);
      expect(container.querySelector(`.home-game-preview--${game}`)).toHaveClass("home-game-preview");
      const panel = declarations(".home-game-preview");
      expect(panel.get("width")).toBe("100%");
      expect(panel.get("box-sizing")).toBe("border-box");
      expect(panel.get("height")).toBe("var(--home-card-preview-height)");
      expect(panel.get("align-self")).toBe("start");
      expect(declarations(".home-dashboard__games-grid").get("--home-card-preview-height")).toBe("120px");
      expect(declarations(".home-dashboard__games-grid", "(width > 540px)").get("--home-card-preview-height")).toBe("156px");
      const card = declarations('.home-dashboard__games-grid :is(.home-game-card, .weekly-card):not(.home-game-card--archive)', "(width > 540px)");
      expect(card.get("grid-template-rows")).toBe("var(--home-card-title-height, 48px) 26px var(--home-card-preview-height) minmax(36px, 1fr)");
    }
  );
});

it("compensates for the Pro card border so preview widths and insets match other games", () => {
  const selector = '.home-dashboard__games-grid :is(.home-game-card, .weekly-card):not(.home-game-card--archive)';
  expect(declarations(".home-dashboard__games-grid .weekly-card").get("--home-card-border-width")).toBe("2px");
  expect(declarations(selector).get("padding")).toBe("calc(14px - var(--home-card-border-width, 0px))");
  expect(declarations(selector, "(width <= 540px)").get("padding")).toBe("calc(12px - var(--home-card-border-width, 0px))");
});

it("shares the measured title height across detailed cards and keeps spare height below the preview", () => {
  const card = declarations('.home-dashboard__games-grid :is(.home-game-card, .weekly-card):not(.home-game-card--archive)', "(width > 540px)");
  expect(card.get("grid-template-rows")).toBe("var(--home-card-title-height, 48px) 26px var(--home-card-preview-height) minmax(36px, 1fr)");
  expect(card.get("row-gap")).toBe("4px");
});

describe("HomeGamePreview crossword palette", () => {
  const crosswordSelector = ":is(.home-game-preview--crossword, .home-game-preview--weekly)";

  it.each(["crossword", "weekly"] as const)("matches iOS cell borders and fills for %s", (game) => {
    const { container } = render(<HomeGamePreview game={game} />);
    expect(container.querySelectorAll(`${crosswordSelector} .home-game-preview__cell:not([data-fill])`).length).toBeGreaterThan(0);
    expect(container.querySelectorAll(`${crosswordSelector} .home-game-preview__cell[data-fill="shaded"]`).length).toBeGreaterThan(0);
    expect(container.querySelectorAll(`${crosswordSelector} .home-game-preview__cell[data-fill="highlight"]`)).toHaveLength(1);

    const palette = declarations(crosswordSelector);
    expect(palette.get("--preview-tint")).toBe("#6b6b6b");
    expect(palette.get("--preview-surface")).toBe("color-mix(in srgb, var(--preview-tint) 10%, black)");

    const cells = declarations(`${crosswordSelector} .home-game-preview__cell`);
    expect(cells.get("border-color")).toBe("color-mix(in srgb, var(--preview-tint) 35%, transparent)");
    expect(cells.get("border-radius")).toBe("2px");
    expect(cells.get("background")).toBe("black");
    expect(declarations(`${crosswordSelector} .home-game-preview__cell[data-fill]`).get("border-color"))
      .toBe("color-mix(in srgb, var(--preview-tint) 85%, transparent)");
    expect(declarations(`${crosswordSelector} .home-game-preview__cell[data-fill="shaded"]`).get("background"))
      .toBe("color-mix(in srgb, var(--preview-tint) 25%, var(--preview-surface))");
    expect(declarations(`${crosswordSelector} .home-game-preview__cell[data-fill="highlight"]`).get("background"))
      .toBe("var(--preview-tint)");
  });
});

describe("HomeGamePreview typography", () => {
  it("uses slightly smaller cell letters in Decifr and Backword previews at each breakpoint", () => {
    expect(declarations(".home-game-preview--decifr .home-game-preview__cell").get("font-size")).toBe("13px");
    expect(declarations(".home-game-preview--backword .bw-letter-cell").get("font-size")).toBe(".875rem");
    const compactCells = ".home-game-preview--decifr .home-game-preview__cell,\n  .home-game-preview--backword .bw-letter-cell";
    expect(declarations(compactCells, "(max-width: 480px)").get("font-size")).toBe(".6875rem");
  });

  it.each(["decifr", "backword", "midword", "anagram", "crossword", "weekly"] as const)(
    "uses the native Outfit Black face for %s preview text",
    (game) => {
      const selector = '.home-game-preview :is(.home-game-preview__cell, .home-game-preview__clue-number, .bw-clue, .bw-letter-cell, .midword-prompt, .midword-letter-row > span)';
      const typography = declarations(selector);
      const { container } = render(<HomeGamePreview game={game} />);
      const textElements = [...container.querySelectorAll(selector)].filter((element) => element.textContent);

      expect(textElements.length).toBeGreaterThan(0);
      expect(typography.get("font-family")).toBe('"Outfit", ui-sans-serif, system-ui, sans-serif');
      expect(typography.get("font-weight")).toBe("900");
      expect(typography.get("letter-spacing")).toBe("normal");
    }
  );

  it("keeps preview ink off-white independently of the card tint and app theme", () => {
    expect(declarations(".home-game-preview").get("--preview-ink")).toBe("#efefef");
    expect(declarations(".home-game-preview--backword").get("--bw-primary")).toBe("var(--preview-ink)");
    expect(declarations(".home-game-preview--midword").get("--midword-text")).toBe("var(--preview-ink)");
  });

  it("matches native label sizing and keeps the Backword clue prefix uniform", () => {
    expect(declarations(".home-game-preview--backword .bw-clue").get("font-size")).toBe(".75rem");
    expect(declarations(".home-game-preview--midword .midword-prompt").get("font-size")).toBe(".75rem");
    const prefix = declarations(".home-game-preview--backword .bw-clue span");
    expect(prefix.get("color")).toBe("inherit");
    expect(prefix.get("margin-right")).toBe("0");
  });
});
