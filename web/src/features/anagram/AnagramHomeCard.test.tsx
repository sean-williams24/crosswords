import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AnagramHomeCard } from "./AnagramHomeCard";

describe("AnagramHomeCard", () => {
  it.each(["light", "dark"])("keeps %s card text colours and matches the iOS badge foreground", (theme) => {
    render(<MemoryRouter><AnagramHomeCard issueNumber={7} score={null} status={{ label: "New", tone: "new" }} streak={3} /></MemoryRouter>);
    const badge = screen.getByLabelText("3-day streak");
    expect(badge.querySelector("svg")).toHaveAttribute("fill", "none");
    expect(badge.querySelector("svg")).toHaveAttribute("stroke", "currentColor");

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const paletteRules = Array.from(styles.matchAll(/(:root|html\[data-theme="light"\])\s*\{([^}]+)\}/g));
    const sharedPalette = paletteRules.filter((rule) => rule[1] === (theme === "light" ? 'html[data-theme="light"]' : ":root")).map((rule) => rule[2]).join("\n");
    const tokens = Object.fromEntries([...sharedPalette.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2]]));
    const resolveToken = (name: string): string => {
      const value = tokens[name];
      const alias = value.match(/^var\(--([\w-]+)\)$/);
      return alias ? resolveToken(alias[1]) : value;
    };
    const cardPalette = styles.match(/html\[data-theme="light"\] \.home-game-card--anagram\s*\{([^}]+)\}/)![1];
    if (theme === "light") {
      for (const match of cardPalette.matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens[match[1]] = match[2];
    }
    const background = resolveToken("anagram-home-card-accent");
    const foreground = resolveToken("anagram-home-card-foreground");
    const badgeForeground = resolveToken("home-card-badge-foreground");
    expect(badgeForeground).toBe(theme === "light" ? "#5c2614" : "#efefef");
    if (theme === "light") {
      expect(background).toBe(resolveToken("anagram-surface"));
      expect(background).toBe("#ffeddb");
      expect(foreground).toBe("#5c2614");
      // Gameplay tiles retain their white lettering on burnt orange.
      expect(resolveToken("anagram-on-accent")).toBe("#ffffff");
    } else {
      expect(background).toBe(resolveToken("anagram-surface"));
      expect(background).toBe("#402b21");
      expect(foreground).toBe("#ffedd9");
    }
    const desktopStyles = readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8");
    expect(desktopStyles).toMatch(/html\[data-theme="light"\] \.home-dashboard__games-grid \.home-game-card--anagram\s*\{[^}]*color:\s*var\(--anagram-home-card-foreground\);/);
    const luminance = (color: string) => {
      const components = color.startsWith("#")
        ? color.slice(1).match(/../g)!.map((channel) => parseInt(channel, 16) / 255)
        : color.match(/[\d.]+/g)!.map(Number);
      return components.reduce((sum, channel, index) => sum + [0.2126, 0.7152, 0.0722][index]
        * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4), 0);
    };
    const light = Math.max(luminance(background), luminance(foreground));
    const dark = Math.min(luminance(background), luminance(foreground));
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
    const badgeLight = Math.max(luminance(background), luminance(badgeForeground));
    const badgeDark = Math.min(luminance(background), luminance(badgeForeground));
    expect((badgeLight + 0.05) / (badgeDark + 0.05)).toBeGreaterThanOrEqual(4.5);
    if (theme === "light") {
      expect(resolveToken("anagram-accent")).toBe("#b3330a");
      expect(styles).toMatch(/\.anagram-home-card__identity strong\s*\{[^}]*color:\s*var\(--anagram-accent\);/);
      expect((luminance(background) + 0.05) / (luminance(resolveToken("anagram-accent")) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
    for (const selector of [".home-status", ".home-game-card__streak"]) {
      const rule = styles.split(`.home-game-card--anagram ${selector} {`)[1].split("}")[0];
      expect(rule).toContain("color: var(--home-card-badge-foreground);");
      expect(rule).toContain("background: color-mix(in srgb, var(--anagram-home-card-foreground) 12%, transparent);");
    }
    const desktopBadgeRule = desktopStyles.split(".home-dashboard__games-grid .home-dashboard__game :is(.home-status, .home-game-card__streak) {")[1].split("}")[0];
    expect(desktopBadgeRule).toContain("color: var(--home-card-badge-foreground);");
    expect(desktopBadgeRule).toContain("background: color-mix(in srgb, var(--home-card-badge-tint) 12%, transparent);");
    expect(desktopStyles).toContain(".home-dashboard__games-grid .home-game-card--anagram { --home-card-badge-tint: var(--anagram-home-card-foreground); }");
    expect(styles).toMatch(/\.home-game-card--anagram \.home-game-card__streak-icon\s*\{[^}]*color:\s*inherit;/);
  });

  it("keeps the card available before its issue number loads", () => {
    render(<MemoryRouter><AnagramHomeCard issueNumber={null} score={null} status={{ label: "New", tone: "new" }} streak={0} /></MemoryRouter>);
    const card = screen.getByRole("link", { name: "Anagram" });
    expect(card).toHaveAttribute("href", "/anagram");
    expect(card.querySelector(".home-game-card__issue")).toBeNull();
    expect(card).not.toHaveTextContent("null");
  });

  it("uses a rearrangement of ANAGRAM in the decorative tile preview", () => {
    render(<MemoryRouter><AnagramHomeCard issueNumber={7} score={null} status={{ label: "New", tone: "new" }} streak={0} /></MemoryRouter>);
    const card = screen.getByRole("link", { name: "Anagram, issue #7" });
    const tiles = [...card.querySelectorAll(".home-game-preview--anagram .home-game-preview__cell")];
    const letters = tiles.map((tile) => tile.textContent);

    expect(letters.join("")).not.toBe("ANAGRAM");
    expect(letters.sort()).toEqual([..."ANAGRAM"].sort());
  });

  it.each([0, 3])("keeps a %i-day streak above status alongside points in the footer", (streak) => {
    render(
      <MemoryRouter>
        <AnagramHomeCard
          issueNumber={7}
          score={4}
          status={{ label: "Solved", tone: "solved" }}
          streak={streak}
        />
      </MemoryRouter>
    );

    const card = screen.getByRole("link", { name: "Anagram, issue #7" });
    const stats = card.querySelector(".anagram-home-card__stats");
    expect(within(card).getByLabelText("Issue #7").parentElement).toBe(card.querySelector(".home-game-card__heading"));

    expect(within(card).queryByText(/letters/i)).not.toBeInTheDocument();
    expect(stats).toHaveClass("home-game-card__stats");
    expect(card.querySelector(".anagram-home-card__details")?.firstElementChild).toBe(stats);
    expect(card.querySelector(".anagram-home-card__details")?.querySelector(".home-status"))
      .toBe(within(card).getByLabelText("Status: Solved"));
    expect(within(stats as HTMLElement).getByText("4")).toBeInTheDocument();
    expect(within(stats as HTMLElement).queryByLabelText("3-day streak")).not.toBeInTheDocument();
    if (streak > 0) {
      expect(within(card).getByLabelText(`${streak}-day streak`).parentElement).toBe(card.querySelector(".home-game-card__badges"));
    } else {
      expect(card.querySelector(".home-game-card__streak")).not.toBeInTheDocument();
    }
  });
});
