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

it("uses the standard 7rem Intervls wordmark in the game masthead", () => {
  const stylesheet = document.createElement("style");
  stylesheet.textContent = readFileSync("src/styles.css", "utf8");
  document.head.append(stylesheet);

  try {
    render(<MemoryRouter><GameMasthead /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "Intervls home" });
    expect(getComputedStyle(within(home).getByRole("img", { name: "Intervls" })).width).toBe("7rem");
  } finally {
    stylesheet.remove();
  }
});

it("keeps the divider full width below the inset navigation and wrapped actions", () => {
  const styles = readFileSync("src/styles.css", "utf8");

  const masthead = styles.match(/\.game-masthead\s*\{[^}]*\}/)?.[0];
  expect(masthead).toContain("padding-top: env(safe-area-inset-top);");
  expect(masthead).toContain("border-bottom: 1px solid var(--app-border);");
  expect(styles).toMatch(/\.game-masthead \.bw-game-menu\s*\{[^}]*top:\s*calc\(env\(safe-area-inset-top\) \+ var\(--game-masthead-height\) \/ 2\)/);
  const inner = styles.match(/\.game-masthead__inner\s*\{[^}]*\}/)?.[0];
  expect(inner).toContain("width: calc(100% - 2 * var(--game-content-inset));");
  expect(inner).toContain("flex-wrap: wrap;");
  expect(inner).not.toContain("border-bottom:");
  expect(styles).toMatch(/\.game-masthead__actions\s*\{[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*flex-end/);
  expect(styles).toMatch(/@media \(max-width: 410px\)\s*\{[^@]*\.game-masthead__inner\s*\{[^}]*padding-inline-start:\s*0;/);
  expect(styles).toMatch(/@media \(max-width: 410px\)\s*\{[^@]*\.game-masthead__actions \.bw-game-action\s*\{[^}]*min-width:\s*44px;/);
});

it("uses Decifr’s responsive divider-to-title gap for game titles", () => {
  const styles = readFileSync("src/styles.css", "utf8");

  expect(styles).toMatch(/\.game-title-spacing\s*\{\s*padding-block-start:\s*clamp\(1\.5rem, 4vw, 2\.5rem\)/);
});
