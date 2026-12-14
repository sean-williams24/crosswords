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
