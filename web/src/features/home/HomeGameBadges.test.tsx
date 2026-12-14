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
});
