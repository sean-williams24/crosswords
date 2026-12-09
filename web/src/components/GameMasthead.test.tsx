import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { GameActionButton } from "./GameActionButton";
import { GameMasthead } from "./GameMasthead";

it("groups the menu, home link, and game actions in the shared masthead", () => {
  render(<MemoryRouter><GameMasthead actionsLabel="Game actions"><GameActionButton action="rules" /></GameMasthead></MemoryRouter>);

  const masthead = within(screen.getByRole("banner"));
  const home = masthead.getByRole("link", { name: "Intervls home" });
  const actions = masthead.getByRole("navigation", { name: "Game actions" });
  expect(masthead.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
  expect(home).toHaveAttribute("href", "/");
  expect(actions.parentElement).toContainElement(home);
  expect(actions).toContainElement(masthead.getByRole("button", { name: "Rules" }));
});

it("uses a 6rem Intervls wordmark in the game masthead", () => {
  const stylesheet = document.createElement("style");
  stylesheet.textContent = readFileSync("src/styles.css", "utf8");
  document.head.append(stylesheet);

  try {
    render(<MemoryRouter><GameMasthead /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "Intervls home" });
    expect(getComputedStyle(within(home).getByRole("img", { name: "Intervls" })).width).toBe("6rem");
  } finally {
    stylesheet.remove();
  }
});

it("aligns wrapped actions to the trailing viewport inset above the full-width divider", () => {
  const styles = readFileSync("src/styles.css", "utf8");

  const masthead = styles.match(/\.game-masthead\s*\{[^}]*\}/)?.[0];
  expect(masthead).toContain("padding-top: env(safe-area-inset-top);");
  expect(masthead).toContain("border-bottom: 1px solid var(--app-border);");
  const inner = styles.match(/\.game-masthead__inner\s*\{[^}]*\}/)?.[0];
  expect(inner).toContain("margin-inline: var(--bw-menu-inset);");
  expect(inner).toContain("padding-inline-start: var(--game-masthead-brand-offset);");
  expect(inner).toContain("flex-wrap: wrap;");
  expect(inner).not.toContain("border-bottom:");
  expect(styles).toMatch(/\.game-masthead__actions\s*\{[^}]*margin-inline-start:\s*auto;[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*flex-end/);
  expect(styles).toMatch(/@media \(max-width: 410px\)\s*\{[^@]*\.game-masthead__inner\s*\{[^}]*padding-inline-start:\s*0;/);
  expect(styles).toMatch(/@media \(max-width: 410px\)\s*\{[^@]*\.game-masthead__brand\s*\{[^}]*margin-inline-start:\s*var\(--game-masthead-brand-offset\);/);
  expect(styles).toMatch(/@media \(max-width: 410px\)\s*\{[^@]*\.game-masthead__actions \.bw-game-action\s*\{[^}]*min-width:\s*44px;/);
});

it("aligns the wordmark with the bottom of the menu icon and gives them more space", () => {
  const styles = readFileSync("src/styles.css", "utf8");

  expect(styles).toContain("--game-masthead-brand-offset: calc(var(--bw-menu-button-size) + .5rem);");
  expect(styles).toMatch(/\.game-masthead \.bw-game-menu\s*\{[^}]*top:\s*calc\(env\(safe-area-inset-top\) \+ var\(--game-masthead-row-height\) \/ 2\)/);
  expect(styles).toMatch(/\.game-masthead \.bw-menu-icon\s*\{[^}]*height:\s*var\(--game-masthead-menu-icon-height\)/);
  const brand = styles.match(/\.game-masthead__brand\s*\{[^}]*\}/)?.[0];
  expect(brand).toContain("min-height: var(--game-masthead-row-height);");
  expect(brand).toContain("padding-block-end: calc((var(--game-masthead-row-height) - var(--game-masthead-menu-icon-height)) / 2);");
  expect(brand).toContain("align-items: end;");
});

it("uses Decifr’s responsive divider-to-title gap for game titles", () => {
  const styles = readFileSync("src/styles.css", "utf8");

  expect(styles).toMatch(/\.game-title-spacing\s*\{\s*padding-block-start:\s*clamp\(1\.5rem, 4vw, 2\.5rem\)/);
});
