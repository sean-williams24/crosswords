import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { parse } from "postcss";
import { DashboardStatusLabel } from "./DashboardStatusLabel";
import { HomeGameBadges } from "./HomeGameBadges";
import { WeeklyCrosswordHomeCard } from "./WeeklyCrosswordHomeCard";
import type { DashboardStatus } from "./backwordStatus";

const statuses: DashboardStatus[] = [
  { label: "New", tone: "new" },
  { label: "In Progress", tone: "progress" },
  { label: "Solved", tone: "solved" },
  { label: "Finished", tone: "solved" },
  { label: "2 guesses", tone: "solved" },
  { label: "Failed", tone: "failed" },
  { label: "Gave up", tone: "failed" }
];

describe("HomeGameBadges", () => {
  it.each(statuses)("groups the streak immediately above $label", status => {
    render(<HomeGameBadges streak={12}><DashboardStatusLabel status={status} /></HomeGameBadges>);
    const streak = screen.getByLabelText("12-day streak");
    const label = screen.getByLabelText(`Status: ${status.label}`);
    expect(streak.parentElement).toHaveClass("home-game-card__badges");
    expect(streak.nextElementSibling).toBe(label);
  });

  it("has no empty streak slot when the streak is zero", () => {
    const { container } = render(<HomeGameBadges streak={0}><DashboardStatusLabel status={statuses[0]} /></HomeGameBadges>);
    expect(container.firstElementChild?.children).toHaveLength(1);
    expect(screen.getByLabelText("Status: New")).toBeInTheDocument();
  });

  it("groups a weekly streak with Unlock on a locked Pro card", () => {
    render(<MemoryRouter><WeeklyCrosswordHomeCard isPro={false} issueNumber={12} score={null} status={statuses[0]} streak={3} /></MemoryRouter>);
    const streak = screen.getByLabelText("3-week streak");
    expect(streak.nextElementSibling).toBe(screen.getByText("Unlock"));
    expect(streak.parentElement).toHaveClass("home-game-card__badges");
  });

  it("keeps the native four-point badge gap independent of results and viewport", () => {
    const styles = parse(readFileSync("src/features/home/homeDesktopGrid.css", "utf8"));
    const badgeRules: Map<string, string>[] = [];
    styles.walkRules(".home-game-card__badges", rule => {
      const values = new Map<string, string>();
      rule.walkDecls(({ prop, value }) => { values.set(prop, value); });
      badgeRules.push(values);
    });
    expect(badgeRules[0].get("display")).toBe("flex");
    expect(badgeRules[0].get("flex-direction")).toBe("column");
    expect(badgeRules[0].get("align-items")).toBe("start");
    expect(badgeRules[0].get("gap")).toBe("4px");
    for (const rule of badgeRules.slice(1)) expect(rule.has("gap")).toBe(false);
  });

  it("keeps titles at the top and moves narrow tall-card streaks beside the issue", () => {
    const styles = parse(readFileSync("src/features/home/homeDesktopGrid.css", "utf8"));
    const tall = styles.nodes.find(node => node.type === "atrule" && node.params === "(width > 540px)");
    expect(tall?.toString()).toContain('grid-template-areas: "identity streak" "issue issue" "preview preview" "details details";');
    expect(tall?.toString()).toMatch(/\.home-game-card__heading > :not\(\.home-game-card__issue\)\s*\{\s*grid-area: identity;\s*align-self: start;/);
    expect(tall?.toString()).toMatch(/\.home-dashboard__game \.home-game-card__issue\s*\{\s*grid-area: issue;\s*align-self: center;/);
    expect(tall?.toString()).toMatch(/\.home-dashboard__game \.home-game-card__streak\s*\{\s*grid-area: streak;/);
    const narrow = styles.nodes.find(node => node.type === "atrule" && node.params === "(540px < width <= 800px)");
    expect(narrow?.toString()).toContain('grid-template-areas: "identity identity" "issue streak" "preview preview" "details details";');
    expect(narrow?.toString()).toContain("grid-template-rows: var(--home-card-title-height, 48px) 34px var(--home-card-preview-height) minmax(36px, 1fr);");
    expect(narrow?.toString()).toMatch(/\.home-dashboard__game :is\(\.home-game-card__issue, \.home-game-card__streak\)\s*\{\s*align-self: end;/);
    expect(narrow?.toString()).not.toContain("padding-block-start");
  });

  it("gives the issue label and lowered streak the same gap above the preview", () => {
    const styles = parse(readFileSync("src/features/home/homeDesktopGrid.css", "utf8"));
    const tall = styles.nodes.find(node => node.type === "atrule" && node.params === "(width > 540px)");
    const narrow = styles.nodes.find(node => node.type === "atrule" && node.params === "(540px < width <= 800px)");
    expect(tall?.toString()).toContain("row-gap: 4px;");
    if (narrow?.type !== "atrule") throw new Error("Missing narrow card layout");
    const alignment = new Map<string, string>();
    narrow.walkRules(".home-dashboard__game :is(.home-game-card__issue, .home-game-card__streak)", rule => {
      rule.walkDecls(({ prop, value }) => { alignment.set(prop, value); });
    });
    expect(alignment.get("align-self")).toBe("end");
    expect(alignment.has("margin-bottom")).toBe(false);
    expect(alignment.has("transform")).toBe(false);
  });
});
