import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { createElement } from "react";
import { parse, type Root } from "postcss";
import { describe, expect, it } from "vitest";
import { BackwordLetterRow } from "./BackwordBoard";

const backword = parse(readFileSync("src/styles.css", "utf8"));
const decifr = parse(readFileSync("src/features/sixLetter/sixLetter.css", "utf8"));

function value(styles: Root, selector: string, property: string) {
  let result: string | undefined;
  styles.walkRules(rule => {
    if (rule.selectors.includes(selector)) {
      rule.walkDecls(property, declaration => { result = declaration.value; });
    }
  });
  return result;
}

describe("Backword gameplay cell sizing", () => {
  it("matches Decifr's responsive board width for both input and history", () => {
    const width = value(decifr, ".six-letter-play-area", "width");
    expect(width).toBe("min(96%, 22rem)");
    for (const selector of [".bw-answer-input", ".bw-guess-history"]) {
      expect(value(backword, `.bw-page--backword-game ${selector}`, "width")).toBe(width);
    }
    expect(value(backword, ".bw-page--backword-game .bw-game-main", "padding-inline"))
      .toBe(value(decifr, ".six-letter-game-content", "padding-inline"));
  });

  it("gives the answer wrapper a definite width so its grid cannot shrink to the text", () => {
    const stylesheet = document.createElement("style");
    stylesheet.textContent = backword.toString();
    document.head.append(stylesheet);
    try {
      const view = render(createElement("div", { className: "bw-page--backword-game" },
        createElement("main", { className: "bw-game-main" },
          createElement("div", { className: "bw-answer-input" },
            createElement(BackwordLetterRow, {
              answer: "CASTLE", input: "", inputError: false, outcome: "inProgress",
              hidden: [0, 1, 2, 3, 4, 5], bonus: new Set<number>(), newlyRevealed: new Set<number>()
            })
          )
        )
      ));
      const row = view.container.querySelector(".bw-letter-row")!;
      expect(row.children).toHaveLength(6);
      expect(getComputedStyle(row.parentElement!).width).toBe("min(96%, 22rem)");
      expect(getComputedStyle(row).width).toBe("100%");
      expect(getComputedStyle(row).gridTemplateColumns).toBe("repeat(6, minmax(0, 1fr))");
    } finally {
      stylesheet.remove();
    }
  });

  it("fits six square cells and the same gaps as Decifr in every row", () => {
    const columns = value(decifr, ".six-letter-row", "grid-template-columns");
    const gap = value(decifr, ".six-letter-play-area .six-letter-board", "--six-letter-gap");
    expect(columns).toBe("repeat(6, minmax(0, 1fr))");
    expect(gap).toBe("clamp(.25rem, 1.3vw, .4375rem)");
    for (const selector of [".bw-letter-row", ".bw-guess-row"]) {
      const scoped = `.bw-page--backword-game ${selector}`;
      expect(value(backword, scoped, "display")).toBe("grid");
      expect(value(backword, scoped, "grid-template-columns")).toBe(columns);
      expect(value(backword, scoped, "--bw-tile-gap")).toBe(gap);
      expect(value(backword, scoped, "--bw-tile-size")).toBe("100%");
    }
    expect(value(backword, ".bw-page--backword-game .bw-guess-row", "width")).toBe("100%");
    for (const selector of [".bw-letter-cell", ".bw-guess-row > span"]) {
      expect(value(backword, selector, "width")).toBe("var(--bw-tile-size)");
      expect(value(backword, selector, "aspect-ratio")).toBe("1");
    }
  });
});
