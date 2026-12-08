import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./features/theme/ThemeProvider";

function renderRoute(route: string) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>
  );
}

describe("Backword website routes", () => {
  it("hides the shared site footer on every route in the mobile layout", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/@media \(max-width: 680px\) \{\s*\.site-footer \{ display: none; \}/);
  });

  it("renders the game dashboard at /", () => {
    renderRoute("/");

    expect(screen.getByRole("region", { name: "Games" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  });

  it.each(["/move", "/recover-history"])("takes retired %s links home without changing browser saves", (route) => {
    const key = "backword:web:progress:v1";
    const saved = '{"old-save":{"schemaVersion":99}}';
    localStorage.setItem(key, saved);
    renderRoute(route);

    expect(screen.getByRole("region", { name: "Games" })).toBeInTheDocument();
    expect(screen.queryByText("Sync and check my saves")).not.toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe(saved);
  });

  it("keeps support accessible in the game menu without offering the retired history recovery", () => {
    renderRoute("/");
    fireEvent.click(screen.getByRole("button", { name: "Open game menu" }));

    expect(screen.queryByRole("link", { name: "Recover old history" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Contact" }).every((link) => link.getAttribute("href") === "/contact")).toBe(true);
  });

  it("opens Stats from the home rating link", async () => {
    renderRoute("/");
    fireEvent.click(screen.getByRole("link", { name: /View stats/ }));

    expect(await screen.findByRole("heading", { name: "Stats" })).toBeInTheDocument();
  });

  it("renders the playable Quick Crossword route", () => {
    renderRoute("/crossword");

    expect(screen.getByRole("heading", { name: "QUICK CROSSWORD" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  });

  it("renders the playable Anagram route", () => {
    renderRoute("/anagram");

    expect(screen.getByRole("heading", { level: 1, name: "ANAGRAM" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Anagram actions" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Intervls home")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  });

  it.each(["/decifr", "/deduce"])("opens Decifr from %s and uses its new canonical URL", async (route) => {
    renderRoute(route);

    expect(await screen.findByRole("heading", { name: "Decifr" })).toBeInTheDocument();
    expect(document.title).toBe("Decifr | Intervls");
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "https://intervls.com/decifr");
  });

  it("provides an in-memory Anagram review puzzle in development", async () => {
    renderRoute("/anagram/review");

    const reviewLabel = await screen.findByText("Review puzzle");
    expect(reviewLabel).toBeInTheDocument();
    expect(reviewLabel.closest("main")).toHaveClass("anagram-main--8");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("dismisses the Anagram information tip from its close button", async () => {
    renderRoute("/anagram/review");

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close tooltip" }));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("dismisses the Anagram information tip when the page is tapped", async () => {
    renderRoute("/anagram/review");

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    fireEvent.click(document.body);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("keeps the marketing page and footer links at /info", () => {
    renderRoute("/info");

    expect(
      screen.getByRole("heading", { level: 1, name: "Intervls" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Download Intervls on the App Store from footer")).toHaveAttribute(
      "href",
      "https://apps.apple.com/app/id6773428497"
    );
    const footer = screen.getByRole("navigation", { name: "Footer" });
    const footerLinks = within(footer).getAllByRole("link");
    expect(footerLinks.map((link) => link.textContent)).toEqual(expect.arrayContaining([
      "Home", "Stats", "Backword", "Midword", "Anagram", "Crossword", "Pro Crossword", "Archive", "Subscribe", "Contact", "Privacy", "Privacy Choices", "Terms"
    ]));
    expect(within(footer).queryByRole("link", { name: "Recover old history" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Play" }).length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Play" })[0]).toHaveAttribute(
      "href",
      "/backword"
    );
    expect(
      screen.getByText(
        "Correctly placed letters stay locked in. On your third and fourth wrong guesses, a free letter is revealed from the end if fewer than three letters are showing. Turn on Hard Mode to play without free letters."
      )
    ).toBeInTheDocument();
  });

  it("renders Backword at /backword with a footer but without marketing navigation", () => {
    localStorage.setItem(
      "backword:web:settings:v1",
      JSON.stringify({
        schemaVersion: 1,
        mode: "normal",
        hasSeenOnboarding: true,
        lastSeenRulesVersion: 2
      })
    );
    renderRoute("/backword");

    expect(screen.queryByRole("link", { name: "Back to home" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Backword" })[0]).toHaveAttribute(
      "src",
      "/brand/backword-logo.png"
    );
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  });

  it("redirects the previous dashboard URL to the home page", () => {
    renderRoute("/home");

    expect(screen.getByRole("region", { name: "Games" })).toBeInTheDocument();
  });

  it("keeps marketing section text before screenshots in mobile source order", () => {
    renderRoute("/info");

    const backwordHeading = screen.getByRole("heading", {
      level: 2,
      name: "Guess the word in five tries"
    });
    const backwordImage = screen.getByAltText("Backword gameplay screen");
    const quickCrosswordImage = screen.getByAltText("Intervls Quick Crossword screen");
    const weeklyHeading = screen.getByRole("heading", {
      level: 2,
      name: "A larger 13 x 13 puzzle for a slower challenge."
    });
    const weeklyImage = screen.getByAltText("Intervls Pro Crossword screen");

    expect(
      backwordHeading.compareDocumentPosition(backwordImage) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      weeklyHeading.compareDocumentPosition(weeklyImage) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(quickCrosswordImage).toHaveAttribute("src", "/screenshots/crossword.png");
  });

  it("renders the privacy route", () => {
    renderRoute("/privacy");

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Policy" })
    ).toBeInTheDocument();
    expect(screen.getByText(/operated by Sean Williams/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Advertising and AdMob" })
    ).toBeInTheDocument();
    const privacyChoices = screen.getByRole("link", { name: "Manage your privacy choices" });
    expect(privacyChoices).toHaveAttribute(
      "href",
      "/privacy-choices"
    );
    expect(privacyChoices.closest("section")).toHaveClass("pt-8", "pb-16", "sm:py-24");
    const topLink = privacyChoices.parentElement;
    expect(topLink).toHaveClass("legal-page__top-link");
    if (!topLink) throw new Error("Privacy choices link is missing its layout wrapper.");
    expect(
      topLink.compareDocumentPosition(screen.getByText(/Last updated/i))
        & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });

  it("renders the terms route", () => {
    renderRoute("/terms");

    expect(
      screen.getByRole("heading", { level: 1, name: "Terms & Conditions" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Pro Features, Purchases, and Subscriptions" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Advertising and Rewards" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });

  it("renders the public privacy choices route", () => {
    renderRoute("/privacy-choices");

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Choices" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Account and Cloud Progress" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
  });

  it("redirects the singular privacy-choice URL to the privacy choices page", () => {
    renderRoute("/privacy-choice");

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy Choices" })
    ).toBeInTheDocument();
  });

  it("renders the contact route with an email hand-off", () => {
    renderRoute("/contact");

    expect(screen.getByText("Contact us")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Send email" })).toHaveAttribute(
      "href",
      "mailto:support@intervls.com"
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toBeInTheDocument();
  });

  it("applies Light mode to game and non-game routes", () => {
    localStorage.setItem("backword:web:theme:v1", "light");
    const game = render(
      <ThemeProvider><MemoryRouter initialEntries={["/backword"]}><App /></MemoryRouter></ThemeProvider>
    );

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(game.container.querySelector(".bw-page")).toBeInTheDocument();
    game.unmount();

    render(
      <ThemeProvider><MemoryRouter initialEntries={["/info"]}><App /></MemoryRouter></ThemeProvider>
    );

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("heading", { level: 1, name: "Intervls" })).toBeInTheDocument();
    localStorage.removeItem("backword:web:theme:v1");
  });
});
