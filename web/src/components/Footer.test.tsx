import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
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

  it.each(["/backword", "/backword/", "/backword/2026-12-22", "/backword?source=home"])("places the Daily Games to Play badge above the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const badgeLink = within(footer).getByRole("link", { name: "Backword on Daily Games to Play" });
    const badge = within(badgeLink).getByRole("img", { name: "Backword on Daily Games to Play" });
    const relaydle = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    expect(badgeLink).toHaveAttribute("href", "https://dailygamestoplay.com/games/backword");
    expect(badgeLink).toHaveAttribute("target", "_blank");
    expect(badgeLink).toHaveAttribute("rel", "noopener");
    expect(badge).toHaveAttribute("src", "https://dailygamestoplay.com/badge/backword-dark.svg");
    expect(badge).toHaveAttribute("width", "260");
    expect(badge).toHaveAttribute("height", "60");
    expect(badgeLink.nextElementSibling).toBe(relaydle);
  });

  it.each(["/", "/decifr", "/crossword", "/weekly-crossword", "/midword", "/anagram", "/archive", "/stats", "/pro", "/info", "/backword-other"])("omits the Backword badge and keeps the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: "Backword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("img", { name: "Backword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" })).toBeInTheDocument();
  });

  it.each(["/decifr", "/decifr/", "/decifr/2026-12-22", "/decifr?source=home"])("preserves the supplied Decifr badge markup above the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Rate Decifr on Daily Games to Play" });
    const badge = within(link).getByRole("img", { name: "Rate Decifr on Daily Games to Play" });
    const relaydle = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    const suppliedMarkup = document.createElement("template");
    suppliedMarkup.innerHTML = '<a href="https://dailygamestoplay.com/games/decifr" rel="noopener"><img src="https://dailygamestoplay.com/badge/decifr.svg?style=rate&amp;theme=auto" alt="Rate Decifr on Daily Games to Play" height="54"></a>';
    expect(link.isEqualNode(suppliedMarkup.content.firstElementChild)).toBe(true);
    expect(badge).toBeVisible();
    expect(link).not.toHaveAttribute("target");
    expect(link.rel.split(/\s+/)).not.toContain("nofollow");
    expect(link.parentElement?.nextElementSibling).toBe(relaydle);
  });

  it.each(["/", "/backword", "/backword/2026-12-22", "/crossword", "/weekly-crossword", "/midword", "/anagram", "/archive", "/stats", "/pro", "/info", "/decifr-other"])("omits the Decifr badge on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: "Rate Decifr on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("img", { name: "Rate Decifr on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" })).toBeInTheDocument();
  });

  it.each(["/crossword", "/crossword/", "/crossword/2026-12-22", "/crossword?source=home"])("preserves the supplied Quick Crossword badge markup above the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Rate Quick Crossword on Daily Games to Play" });
    const badge = within(link).getByRole("img", { name: "Rate Quick Crossword on Daily Games to Play" });
    const relaydle = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    const suppliedMarkup = document.createElement("template");
    suppliedMarkup.innerHTML = '<a href="https://dailygamestoplay.com/games/quick-crossword" rel="noopener"><img src="https://dailygamestoplay.com/badge/quick-crossword.svg?style=rate&amp;theme=auto" alt="Rate Quick Crossword on Daily Games to Play" height="54"></a>';
    expect(link.isEqualNode(suppliedMarkup.content.firstElementChild)).toBe(true);
    expect(badge).toBeVisible();
    expect(link).not.toHaveAttribute("target");
    expect(link.rel.split(/\s+/)).not.toContain("nofollow");
    expect(link.parentElement?.nextElementSibling).toBe(relaydle);
  });

  it.each(["/", "/backword", "/backword/2026-12-22", "/decifr", "/decifr/2026-12-22", "/weekly-crossword", "/weekly-crossword/2026-12-20", "/midword", "/anagram", "/archive", "/stats", "/pro", "/info", "/crossword-other"])("omits the Quick Crossword badge on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: "Rate Quick Crossword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("img", { name: "Rate Quick Crossword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" })).toBeInTheDocument();
  });

  it.each(["/midword", "/midword/", "/midword/2026-12-22", "/midword?source=home"])("preserves the supplied Midword badge markup above the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Rate Midword on Daily Games to Play" });
    const badge = within(link).getByRole("img", { name: "Rate Midword on Daily Games to Play" });
    const relaydle = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    const suppliedMarkup = document.createElement("template");
    suppliedMarkup.innerHTML = '<a href="https://dailygamestoplay.com/games/midword" rel="noopener"><img src="https://dailygamestoplay.com/badge/midword.svg?style=rate&amp;theme=auto" alt="Rate Midword on Daily Games to Play" height="54"></a>';
    expect(link.isEqualNode(suppliedMarkup.content.firstElementChild)).toBe(true);
    expect(badge).toBeVisible();
    expect(link).toHaveAttribute("href", "https://dailygamestoplay.com/games/midword");
    expect(link).not.toHaveAttribute("target");
    expect(link.rel.split(/\s+/)).not.toContain("nofollow");
    expect(link.parentElement?.nextElementSibling).toBe(relaydle);
  });

  it.each(["/", "/backword", "/backword/2026-12-22", "/decifr", "/crossword", "/weekly-crossword", "/anagram", "/archive", "/stats", "/pro", "/info", "/midword-other"])("omits the Midword badge on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: "Rate Midword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("img", { name: "Rate Midword on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" })).toBeInTheDocument();
  });

  it.each(["/anagram", "/anagram/", "/anagram/2026-12-22", "/anagram?source=home"])("preserves the supplied Anagram badge markup above the relaydle credit on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: "Rate Anagram on Daily Games to Play" });
    const badge = within(link).getByRole("img", { name: "Rate Anagram on Daily Games to Play" });
    const relaydle = within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" });

    const suppliedMarkup = document.createElement("template");
    suppliedMarkup.innerHTML = '<a href="https://dailygamestoplay.com/games/anagram-intervls" rel="noopener"><img src="https://dailygamestoplay.com/badge/anagram-intervls.svg?style=rate&amp;theme=auto" alt="Rate Anagram on Daily Games to Play" height="54"></a>';
    expect(link.isEqualNode(suppliedMarkup.content.firstElementChild)).toBe(true);
    expect(badge).toBeVisible();
    expect(link).toHaveAttribute("href", "https://dailygamestoplay.com/games/anagram-intervls");
    expect(link).not.toHaveAttribute("target");
    expect(link.rel.split(/\s+/)).not.toContain("nofollow");
    expect(link.parentElement?.nextElementSibling).toBe(relaydle);
  });

  it.each(["/", "/backword", "/backword/2026-12-22", "/decifr", "/crossword", "/weekly-crossword", "/midword", "/archive", "/stats", "/pro", "/info", "/anagram-other"])("omits the Anagram badge on %s", (path) => {
    render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).queryByRole("link", { name: "Rate Anagram on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).queryByRole("img", { name: "Rate Anagram on Daily Games to Play" })).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "Listed on relaydle, the daily games directory" })).toBeInTheDocument();
  });

  it.each([
    ["/decifr", "Rate Decifr on Daily Games to Play"],
    ["/crossword", "Rate Quick Crossword on Daily Games to Play"],
    ["/midword", "Rate Midword on Daily Games to Play"],
    ["/anagram", "Rate Anagram on Daily Games to Play"]
  ])("keeps the rating badge at its own 54px height and automatic width on %s", (path, name) => {
    const stylesheet = document.createElement("style");
    stylesheet.textContent = readFileSync("src/styles.css", "utf8");
    document.head.append(stylesheet);

    try {
      render(<MemoryRouter initialEntries={[path]}><Footer /></MemoryRouter>);
      const badge = screen.getByRole("img", { name });

      expect(getComputedStyle(badge).height).toBe("54px");
      expect(getComputedStyle(badge).width).toBe("auto");
      expect(getComputedStyle(badge.parentElement!.parentElement!).justifySelf).toBe("center");
    } finally {
      stylesheet.remove();
    }
  });

  it("centers the badge at 80% of the text credit width instead of the shared 36px image height", () => {
    const stylesheet = document.createElement("style");
    stylesheet.textContent = readFileSync("src/styles.css", "utf8");
    document.head.append(stylesheet);

    try {
      render(<MemoryRouter initialEntries={["/backword"]}><Footer /></MemoryRouter>);
      const badge = screen.getByRole("img", { name: "Backword on Daily Games to Play" });
      const badgeLink = screen.getByRole("link", { name: "Backword on Daily Games to Play" });
      const credits = badgeLink.parentElement!;

      expect(getComputedStyle(credits).display).toBe("grid");
      expect(getComputedStyle(credits).gridTemplateColumns).toBe("minmax(0, 1fr)");
      expect(getComputedStyle(credits).width).toBe("max-content");
      expect(getComputedStyle(credits).maxWidth).toBe("100%");
      expect(getComputedStyle(badgeLink).position).toBe("relative");
      expect(getComputedStyle(badgeLink).aspectRatio).toBe("13 / 3");
      expect(getComputedStyle(badgeLink).width).toBe("80%");
      expect(getComputedStyle(badgeLink).justifySelf).toBe("center");
      expect(getComputedStyle(badge).position).toBe("absolute");
      expect(getComputedStyle(badge).width).toBe("100%");
      expect(getComputedStyle(badge).height).toBe("100%");
    } finally {
      stylesheet.remove();
    }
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
