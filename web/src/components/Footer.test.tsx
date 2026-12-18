import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  user: null as { id: string } | null,
  entitlement: null as { isPro: boolean; expiresAt: string | null } | null
}));

vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => auth }));

import { Footer } from "./Footer";

describe("Footer", () => {
  beforeEach(() => {
    auth.user = null;
    auth.entitlement = null;
  });

  it("organizes footer columns and links in the requested order", () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const footer = screen.getByRole("navigation", { name: "Footer" });
    const groups = [
      {
        title: "Intervls",
        links: [["Home", "/"], ["Stats", "/stats"], ["Sign in", "/sign-in"]]
      },
      {
        title: "Free games",
        links: [
          ["Decifr", "/decifr"],
          ["Backword", "/backword"],
          ["Crossword", "/crossword"],
          ["Midword", "/midword"],
          ["Anagram", "/anagram"]
        ]
      },
      {
        title: "Pro Account",
        links: [
          ["Pro Crossword", "/pro?return_to=%2Fweekly-crossword"],
          ["Archive", "/pro?return_to=%2Farchive"],
          ["Subscribe", "/pro"]
        ]
      },
      {
        title: "Support",
        links: [["Info", "/info"], ["Contact", "/contact"]]
      },
      {
        title: "Legal",
        links: [["Privacy", "/privacy"], ["Privacy Choices", "/privacy-choices"], ["Terms", "/terms"]]
      },
      {
        title: "Socials",
        links: [
          ["Instagram", "https://instagram.com/playintervls"],
          ["TikTok", "https://www.tiktok.com/@playintervls"],
          ["Facebook", "https://www.facebook.com/share/1CWvuRkqxe/?mibextid=wwXIfr"]
        ]
      }
    ];

    expect(within(footer).getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent))
      .toEqual(groups.map(({ title }) => title));
    expect(within(footer).getAllByRole("link")).toHaveLength(19);
    for (const { title, links } of groups) {
      const group = within(footer).getByRole("region", { name: title });
      expect(within(group).getByRole("heading", { name: title, level: 2 })).toBeInTheDocument();
      const list = within(group).getByRole("list");
      expect(within(list).getAllByRole("listitem")).toHaveLength(links.length);
      expect(within(list).getAllByRole("link").map((link) => link.textContent))
        .toEqual(links.map(([label]) => label));
      for (const [label, destination] of links) {
        expect(within(list).getByRole("link", { name: label })).toHaveAttribute("href", destination);
      }
    }

    expect(screen.getByRole("link", { name: "Download Intervls on the App Store from footer" })).toBeInTheDocument();
  });

  it("credits relaydle with a plain directory link in the footer", () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    expect(link).toHaveAttribute("href", "https://relaydle.com/");
    expect(link.rel.split(/\s+/)).not.toContain("nofollow");
  });

  it("places the coral Intervls wordmark directly above the copyright", () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const logo = within(footer).getByRole("img", { name: "Intervls" });
    const copyright = within(footer).getByText("© 2026");

    expect(logo).toHaveAttribute("src", "/brand/intervls-coral.png");
    expect(logo.nextElementSibling).toBe(copyright);
  });

  it("uses equal-width link columns with equal gaps at every breakpoint and flanks the top row on large screens", () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const navigation = within(footer).getByRole("navigation", { name: "Footer" });
    const branding = within(footer).getByRole("img", { name: "Intervls" }).parentElement;
    const badge = within(footer).getByRole("link", { name: "Download Intervls on the App Store from footer" });
    const layout = navigation.parentElement;

    expect(footer).toHaveClass("px-0", "lg:px-6");
    expect(layout).toHaveClass("grid", "items-start", "justify-items-center", "gap-8", "lg:grid-cols-[auto_minmax(0,1fr)_auto]", "lg:gap-x-16");
    expect(branding?.parentElement).toBe(layout);
    expect(badge.parentElement?.parentElement).toBe(layout);
    expect(navigation).toHaveClass("order-1", "lg:order-2", "justify-self-stretch", "grid-cols-2", "sm:grid-cols-3", "lg:grid-cols-6", "gap-x-4");
    expect(branding).toHaveClass("order-2", "flex-col", "items-center", "lg:order-1", "lg:items-start", "lg:justify-self-start");
    expect(badge.parentElement).toHaveClass("order-3", "lg:justify-self-end");
  });

  it("centers the three-column compact grid with equal side space and restores the full desktop width", () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);

    const navigation = screen.getByRole("navigation", { name: "Footer" });
    expect(navigation).toHaveClass("sm:grid-cols-3", "sm:w-max", "sm:max-w-full", "sm:justify-self-center");
    expect(navigation).toHaveClass("lg:grid-cols-6", "lg:w-auto", "lg:justify-self-stretch");
  });

  it("sends non-Pro subscribers to Pro and Pro subscribers to the protected destinations", () => {
    const { rerender } = render(<MemoryRouter><Footer /></MemoryRouter>);
    const footer = screen.getByRole("navigation", { name: "Footer" });

    expect(within(footer).getByRole("link", { name: "Pro Crossword" })).toHaveAttribute("href", "/pro?return_to=%2Fweekly-crossword");
    expect(within(footer).getByRole("link", { name: "Archive" })).toHaveAttribute("href", "/pro?return_to=%2Farchive");
    expect(within(footer).getByRole("link", { name: "Anagram" })).toHaveAttribute("href", "/anagram");
    expect(within(footer).getByRole("link", { name: "Midword" })).toHaveAttribute("href", "/midword");
    expect(within(footer).getByRole("link", { name: "Subscribe" })).toHaveAttribute("href", "/pro");

    auth.user = { id: "player-1" };
    auth.entitlement = { isPro: true, expiresAt: null };
    rerender(<MemoryRouter><Footer /></MemoryRouter>);

    expect(within(footer).getByRole("link", { name: "Pro Crossword" })).toHaveAttribute("href", "/weekly-crossword");
    expect(within(footer).getByRole("link", { name: "Archive" })).toHaveAttribute("href", "/archive");
    expect(within(footer).getByRole("link", { name: "Midword" })).toHaveAttribute("href", "/midword");
    expect(within(footer).queryByRole("link", { name: "Subscribe" })).not.toBeInTheDocument();
    const intervls = within(footer).getByRole("region", { name: "Intervls" });
    expect(within(intervls).getByRole("link", { name: "Your Account" })).toHaveAttribute("href", "/player-profile");
    expect(within(intervls).getByRole("link", { name: "Stats" })).toHaveAttribute("href", "/stats");
    expect(within(intervls).queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    const proAccount = within(footer).getByRole("region", { name: "Pro Account" });
    expect(within(proAccount).getAllByRole("link").map((link) => link.textContent))
      .toEqual(["Pro Crossword", "Archive"]);
  });
});
