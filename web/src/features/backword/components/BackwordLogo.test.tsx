import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { BackwordLogo } from "./BackwordLogo";
import { ThemeProvider } from "../../theme/ThemeProvider";

describe("BackwordLogo", () => {
  it.each([true, false])("renders only the game wordmark with large=%s", (large) => {
    render(<BackwordLogo large={large} />);

    const logo = screen.getByRole("img", { name: "Backword" });
    expect(logo).toHaveAttribute("src", "/brand/backword-logo.png");
    expect(screen.getAllByRole("img")).toEqual([logo]);
  });

  it("uses the iOS light logo artwork in Light mode", () => {
    window.localStorage.setItem("backword:web:theme:v1", "light");
    render(<ThemeProvider><BackwordLogo /></ThemeProvider>);

    expect(screen.getByRole("img", { name: "Backword" })).toHaveAttribute(
      "src",
      "/brand/backword-logo-light.png"
    );
  });

  it("centers the header lockup independently of menu and action widths", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    for (const header of ["bw-game-header", "home-dashboard__header"]) {
      expect(styles).toMatch(new RegExp(`\\.${header}\\s*\\{[^}]*grid-template-columns:\\s*minmax\\(0, 1fr\\) auto minmax\\(0, 1fr\\)`));
    }
    expect(styles).toMatch(/\.home-dashboard__header > a\[aria-label="Intervls home"\]\s*\{[^}]*grid-column:\s*2;[^}]*justify-self:\s*center/);
    expect(styles).toMatch(/\.bw-logo-lockup\s*\{[^}]*grid-column:\s*2;[^}]*justify-self:\s*center;[^}]*width:\s*74px/);
    expect(styles).toMatch(/\.bw-logo-lockup--large\s*\{[^}]*width:\s*149px/);
    expect(styles).toMatch(/\.home-dashboard__header \.bw-logo-lockup\s*\{[^}]*width:\s*141px/);
    expect(styles).toMatch(/@media \(max-width: 680px\)\s*\{[\s\S]*?\.home-dashboard__header \.bw-logo-lockup\s*\{[^}]*width:\s*113px/);
    expect(styles).toMatch(/\.bw-game-header \.bw-logo-lockup--large\s*\{[^}]*width:\s*clamp\(80px, calc\(100vw - 208px\), 149px\)/);
  });
});
