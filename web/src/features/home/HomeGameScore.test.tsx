import { readFileSync } from "node:fs";
import { parse } from "postcss";
import { render, screen } from "@testing-library/react";
import { HomeGameScore } from "./HomeGameScore";

const grid = parse(readFileSync("src/features/home/homeDesktopGrid.css", "utf8"));
const base = parse(readFileSync("src/styles.css", "utf8"));

function declarations(selector: string) {
  const values = new Map<string, string>();
  grid.walkRules(selector, rule => {
    rule.walkDecls(({ prop, value }) => { values.set(prop, value); });
  });
  return values;
}

function palette(cardClass: string, theme: string) {
  const originalTheme = document.documentElement.getAttribute("data-theme");
  document.documentElement.setAttribute("data-theme", theme);
  const container = document.createElement("div");
  container.className = "home-dashboard__games-grid";
  const card = document.createElement("div");
  card.className = cardClass;
  container.append(card);
  document.body.append(container);
  const tokens = new Map<string, string>();
  try {
    for (const selector of [":root", ...(theme === "light" ? ['html[data-theme="light"]'] : [])]) {
      base.walkRules(selector, rule => {
        rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
      });
    }
    for (const element of [container, card]) {
      grid.walkRules(rule => {
        if (rule.parent?.type !== "root" || !element.matches(rule.selector)) return;
        rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
      });
    }
    const resolve = (token: string): string => {
      const value = tokens.get(token)!;
      return value.startsWith("var(") ? resolve(value.slice(4, -1)) : value;
    };
    return [resolve("--home-card-score-foreground"), resolve("--home-card-score-maximum-foreground")];
  } finally {
    container.remove();
    if (originalTheme === null) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", originalTheme);
  }
}

describe("Home points presentation", () => {
  it.each([
    ["home-game-card--backword", "light", "#ffffff", "#231735"],
    ["home-game-card--backword", "dark", "#eeeeee", "#eeeeee"],
    ["home-game-card--crossword", "light", "#ffffff", "#eeeeee"],
    ["home-game-card--crossword", "dark", "#eeeeee", "#eeeeee"],
    ["weekly-card", "light", "#ffffff", "#eeeeee"],
    ["weekly-card", "dark", "#eeeeee", "#eeeeee"],
    ["home-game-card--decifr", "light", "#ffffff", "#231735"],
    ["home-game-card--decifr", "dark", "#231735", "#231735"],
    ["home-game-card--midword", "light", "#ffffff", "#231735"],
    ["home-game-card--midword", "dark", "#231735", "#231735"],
    ["home-game-card--anagram", "light", "#5c2614", "#5c2614"],
    ["home-game-card--anagram", "dark", "#ffedd9", "#ffedd9"]
  ])("matches native points and denominator colours for %s in %s", (card, theme, score, maximum) => {
    expect(palette(card, theme)).toEqual([score, maximum]);
  });

  it("tints the denominator once and uses the same palette for perfect scores", () => {
    const score = declarations(".home-dashboard__games-grid .home-dashboard__game .home-game-card__score strong");
    const maximum = declarations(".home-dashboard__games-grid .home-dashboard__game .home-game-card__score small");
    expect(score.get("color")).toBe("var(--home-card-score-foreground)");
    expect(score.get("font-size")).toBe("24px");
    expect(maximum.get("color")).toBe("color-mix(in srgb, var(--home-card-score-maximum-foreground) 70%, transparent)");
    expect(maximum.get("opacity")).toBe("1");
    expect(grid.toString()).not.toContain(".is-perfect");
  });

  it("places results at the trailing footer edge and lets them wrap below badges", () => {
    const footer = declarations(".home-dashboard__game :is(.home-game-card__details, .weekly-card__details, .anagram-home-card__details, .midword-home-card__details)");
    expect(footer.get("display")).toBe("flex");
    expect(footer.get("flex-wrap")).toBe("wrap");
    expect(footer.get("align-items")).toBe("end");
    expect(declarations(".home-game-card__badges").get("order")).toBe("-1");
    const result = declarations(".home-dashboard__game :is(.home-game-card__score, .home-crossword-card__result)");
    expect(result.get("margin-inline-start")).toBe("auto");
    expect(result.get("align-self")).toBe("end");
    expect(grid.toString()).not.toContain('"score score preview"');
  });

  it("separates compact results from previews and aligns their text with the preview bottom", () => {
    const mobile = grid.nodes.find(node => node.type === "atrule" && node.params === "(width <= 540px)");
    expect(mobile?.type).toBe("atrule");
    if (mobile?.type !== "atrule") return;
    const card = mobile.nodes.find(node => node.type === "rule" && node.selector === '.home-dashboard__games-grid :is(.home-game-card, .weekly-card):not(.home-game-card--archive)');
    expect(card?.toString()).toContain("gap: 4px 12px;");
    const results = mobile.nodes.find(node => node.type === "rule" && node.selector === '.home-dashboard__game .home-game-card__score strong');
    expect(results?.toString()).toContain("display: block;");
    expect(results?.toString()).toContain("line-height: 1;");
    expect(results?.toString()).toContain("margin-block-end: -.13em;");
    const dimensions = mobile.nodes.find(node => node.type === "rule" && node.selector === '.home-crossword-card__result .home-crossword-card__size');
    expect(dimensions?.toString()).toContain("line-height: 1;");
    expect(dimensions?.toString()).toContain("margin-block-end: 0;");
    expect(dimensions?.toString()).not.toContain("-.13em");
  });

  it.each(["Bold", "Medium"])("uses the bundled Outfit %s metrics to trim the result baseline", weight => {
    const font = readFileSync(`public/fonts/Outfit-${weight}.ttf`);
    const tables = new Map<string, number>();
    for (let index = 0; index < font.readUInt16BE(4); index++) {
      const offset = 12 + 16 * index;
      tables.set(font.toString("ascii", offset, offset + 4), font.readUInt32BE(offset + 8));
    }
    const unitsPerEm = font.readUInt16BE(tables.get("head")! + 18);
    const ascent = font.readInt16BE(tables.get("hhea")! + 4);
    const descent = font.readInt16BE(tables.get("hhea")! + 6);
    const bottomSpace = (unitsPerEm - ascent - descent) / (2 * unitsPerEm);
    expect(bottomSpace).toBe(.13);
  });

  it.each([0, 3, 5])("keeps the %i-point numerator and denominator together", score => {
    const { container } = render(<HomeGameScore score={score} />);
    expect(screen.getByText(String(score)).nextElementSibling).toBe(screen.getByText("/ 5"));
    expect(container.firstElementChild).toHaveClass("home-game-card__score");
    expect(declarations(".home-dashboard__games-grid .home-dashboard__game .home-game-card__score").get("align-items")).toBe("center");
  });
});
