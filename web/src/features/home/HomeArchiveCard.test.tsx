import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { parse } from "postcss";
import { MemoryRouter } from "react-router-dom";
import { HomeArchiveCard } from "./HomeArchiveCard";

const auth = vi.hoisted(() => ({ isPro: false }));
vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({ entitlement: auth.isPro ? { isPro: true } : null })
}));

const desktopStyles = readFileSync(resolve(process.cwd(), "src/features/home/homeDesktopGrid.css"), "utf8");
const wideStyles = parse(desktopStyles).nodes
  .filter((node) => node.type === "atrule")
  .find((node) => node.params === "(min-width: 1136px)");

function renderArchiveCard({ wideViewport = false, wordExpanded = false } = {}) {
  render(
    <MemoryRouter>
      <style>{desktopStyles}</style>
      {/* jsdom does not apply media queries. Apply the wide rules to simulate a matching viewport. */}
      {wideViewport ? <style>{wideStyles?.nodes?.map((rule) => rule.toString()).join("\n")}</style> : null}
      <div className="home-dashboard__daily-layout">
        <section aria-label="Word of the Day" className={wordExpanded ? "wotd-widget wotd-widget--wide-expanded" : "wotd-widget"} />
        <HomeArchiveCard />
      </div>
    </MemoryRouter>
  );
}

describe("HomeArchiveCard", () => {
  it("uses a thin white border without changing the card dimensions", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.home-game-card::after\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*border:\s*1px solid transparent;/);
    expect(styles).toMatch(/\.home-game-card--archive::after,\s*\.home-game-card--archive:focus-visible::after\s*\{[^}]*border-color:\s*#fff;/);
  });

  it.each([false, true])("opens the full archive through the correct access route (Pro: %s)", (isPro) => {
    auth.isPro = isPro;
    renderArchiveCard();
    const card = screen.getByRole("link", { name: "Archive" });
    expect(card).toHaveAttribute("href", isPro ? "/archive" : "/pro?return_to=%2Farchive");
    expect(card).toHaveClass("home-game-card", "home-game-card--archive");
    expect(card.querySelector(".home-game-card__identity")).toHaveTextContent("Archive");
    const description = screen.getByText("Unlock the full archive for all six games").closest("p");
    expect(description?.previousElementSibling).toHaveClass("home-archive-card__title");
    expect(description?.parentElement).toHaveClass("home-game-card__identity");
    expect(card).toHaveAccessibleDescription("Unlock the full archive for all six games");
    expect(card.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the compact copy below the wide desktop breakpoint", () => {
    auth.isPro = false;
    renderArchiveCard({ wordExpanded: true });

    expect(screen.getByRole("link", { name: "Archive" })).toHaveAccessibleDescription("Unlock the full archive for all six games");
    expect(screen.queryByRole("list", { name: "Games in the archive" })).not.toBeInTheDocument();
    expect(screen.getByText("Included with Pro")).not.toBeVisible();
  });

  it.each([false, true])("shows the archive contents while wide Word of the Day is expanded (Pro: %s)", (isPro) => {
    auth.isPro = isPro;
    renderArchiveCard({ wideViewport: true });

    const card = screen.getByRole("link", { name: "Archive" });
    const wordOfTheDay = screen.getByRole("region", { name: "Word of the Day" });
    expect(card).toHaveAccessibleDescription("Unlock the full archive for all six games");

    wordOfTheDay.classList.add("wotd-widget--wide-expanded");

    expect(card).toHaveAccessibleDescription("Catch up on missed puzzles. Browse past editions by month.");
    const games = within(card).getByRole("list", { name: "Games in the archive" });
    expect(games).toBeVisible();
    expect(within(games).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Decifr", "Backword", "Midword", "Anagram", "Quick Crossword", "Pro Crossword"
    ]);
    expect(screen.getAllByRole("link")).toEqual([card]);
    if (isPro) {
      expect(within(card).queryByText("Included with Pro")).not.toBeInTheDocument();
    } else {
      expect(within(card).getByText("Included with Pro")).toBeVisible();
    }

    wordOfTheDay.classList.remove("wotd-widget--wide-expanded");

    expect(games).not.toBeVisible();
    expect(card).toHaveAccessibleDescription("Unlock the full archive for all six games");
  });
});
