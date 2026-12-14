import { readFileSync } from "node:fs";
import { parse } from "postcss";

const grid = parse(readFileSync("src/features/home/homeDesktopGrid.css", "utf8"));
const stylesheets = [
  parse(readFileSync("src/styles.css", "utf8")),
  parse(readFileSync("src/features/midword/midword.css", "utf8")),
  parse(readFileSync("src/features/sixLetter/sixLetter.css", "utf8")),
  grid
];

function assetColor(name: string, theme: string) {
  const asset = JSON.parse(readFileSync(`../Backword/Resources/Assets.xcassets/${name}.colorset/Contents.json`, "utf8"));
  const entry = asset.colors.find((entry: { appearances?: { value: string }[] }) =>
    theme === "dark" ? entry.appearances?.some(value => value.value === "dark") : !entry.appearances);
  return ["red", "green", "blue"].map(channel => {
    const value = entry.color.components[channel];
    return value.startsWith("0x") ? parseInt(value.slice(2), 16) / 255 : Number(value);
  });
}

function issueForeground(card: string, theme: string) {
  const tokens = new Map<string, string>();
  for (const stylesheet of stylesheets) {
    for (const selector of [":root", ...(theme === "light" ? ['html[data-theme="light"]'] : [])]) {
      stylesheet.walkRules(selector, rule => {
        rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
      });
    }
    for (const selector of [card, ".home-dashboard__games-grid", `.home-dashboard__games-grid ${card}`]) {
      stylesheet.walkRules(selector, rule => {
        rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
      });
    }
  }
  let color = tokens.get("--home-card-issue-foreground")!;
  while (color.startsWith("var(")) color = tokens.get(color.slice(4, -1))!;
  return color.startsWith("#")
    ? color.slice(1).match(/../g)!.map(channel => parseInt(channel, 16) / 255)
    : color.slice(11, -1).split(" ").map(Number);
}

describe("Home issue number colours", () => {
  it.each(["light", "dark"])("matches native card foregrounds in %s mode", theme => {
    const cards = [
      [".home-game-card--backword", assetColor("TextPrimary", "dark")],
      [".home-game-card--crossword", assetColor("TextPrimary", "dark")],
      [".home-game-card--midword", assetColor("MidwordHomeCardForeground", theme)],
      [".home-game-card--anagram", assetColor("AnagramHomeCardForeground", theme)],
      [".weekly-card", assetColor("SolvedGold", "dark")],
      [".home-game-card--decifr", [35 / 255, 23 / 255, 53 / 255]]
    ] as const;
    for (const [card, native] of cards) {
      const channels = issueForeground(card, theme);
      expect(channels).toHaveLength(3);
      channels.forEach((channel, index) => expect(Math.abs(channel - native[index])).toBeLessThan(0.5 / 255));
    }
  });

  it("applies the native 58% tint once at every viewport width", () => {
    const rules: string[] = [];
    grid.walkRules(rule => {
      if (rule.selector.includes(".home-game-card__issue")) rules.push(rule.toString());
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]).toContain("color: color-mix(in srgb, var(--home-card-issue-foreground) 58%, transparent);");
    expect(rules[0]).toContain("opacity: 1;");
    const native = readFileSync("../Backword/Views/HomeScreen/HomeCardIssueNumber.swift", "utf8");
    expect(native).toContain(".foregroundColor(color.opacity(0.58))");
  });
});
