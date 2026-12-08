import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const testAuth = vi.hoisted(() => ({
  value: {
    ready: true,
    user: { id: "player-1" } as { id: string } | null,
    debugProOverrideActive: false,
    debugProOverrideAvailable: true,
    setDebugProOverride: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
    deleteAccount: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock("../../auth/AuthProvider", () => ({ useAuth: () => testAuth.value }));

import { GameMenu } from "./GameMenu";
import { ThemeProvider } from "../../theme/ThemeProvider";

function ControlledMenu() {
  const [isOpen, setIsOpen] = useState(false);
  return <GameMenu isOpen={isOpen} onClose={() => setIsOpen(false)} onOpen={() => setIsOpen(true)} />;
}

function renderMenu(initialPath = "/menu-test", controlled = false) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[initialPath]}><Routes>
    <Route path="*" element={controlled ? <ControlledMenu /> : <GameMenu />} />
    <Route path="/" element={<p>Home</p>} />
  </Routes></MemoryRouter></ThemeProvider>);
}

describe("GameMenu account actions", () => {
  beforeEach(() => {
    testAuth.value = { ready: true, user: { id: "player-1" }, debugProOverrideActive: false, debugProOverrideAvailable: true, setDebugProOverride: vi.fn(), signOut: vi.fn().mockResolvedValue(undefined), deleteAccount: vi.fn().mockResolvedValue(undefined) };
    document.body.removeAttribute("style");
    window.localStorage.removeItem("backword:web:theme:v1");
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it.each([false, true])("dismisses only on backdrop clicks (controlled: %s)", async (controlled) => {
    const user = userEvent.setup();
    renderMenu("/menu-test", controlled);
    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    const dialog = screen.getByRole("dialog", { name: "Game navigation" });
    fireEvent.click(dialog);
    fireEvent.click(within(dialog).getByRole("heading", { name: "Appearance" }));
    expect(dialog).toBeInTheDocument();
    fireEvent.click(dialog.parentElement!);
    expect(screen.queryByRole("dialog", { name: "Game navigation" })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("lists Decifr after the other free games and before Pro Crossword", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const navigation = screen.getByRole("navigation", { name: "Game navigation links" });
    expect(within(navigation).getAllByRole("link").slice(0, 8).map((link) => link.textContent)).toEqual([
      "Home",
      "Backword",
      "Quick Crossword",
      "Anagram",
      "Midword",
      "Decifr",
      "Pro Crossword",
      "Archive"
    ]);
    expect(within(navigation).getByRole("link", { name: "Decifr" })).toHaveAttribute("href", "/decifr");
  });

  it('shows a single "Your Account" link for signed-in players without account actions', async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const menu = screen.getByRole("dialog", { name: "Game navigation" });
    const profile = within(menu).getByRole("link", { name: "Your Account" });
    expect(profile).toHaveAttribute("href", "/player-profile");
    expect(profile).toHaveClass("bw-menu-link", "bw-menu-link--primary", "bw-menu-auth");
    expect(within(menu).getAllByRole("link", { name: "Your Account" })).toHaveLength(1);
    expect(within(menu).getByRole("link", { name: "Stats" })).toHaveAttribute("href", "/stats");
    expect(within(menu).queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(within(menu).queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
    expect(within(menu).queryByRole("button", { name: "Delete Account" })).not.toBeInTheDocument();
  });

  it("centres the coral Intervls logo in the drawer header with the close button on the right", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const menu = screen.getByRole("dialog", { name: "Game navigation" });
    const logo = within(menu).getByRole("img", { name: "Intervls" });
    const close = within(menu).getByRole("button", { name: "Close game menu" });

    expect(logo).toHaveAttribute("src", "/brand/intervls-coral.png");
    expect(logo.nextElementSibling).toBe(close);

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toMatch(/\.bw-menu-panel__heading \{[^}]*display: grid;[^}]*grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\)/);
    expect(styles).toMatch(/\.bw-menu-logo \{[^}]*grid-area: 1 \/ 2;/);
    expect(styles).toMatch(/\.bw-menu-panel__heading > \.bw-menu-close \{[^}]*grid-area: 1 \/ 3;[^}]*justify-self: end;/);
  });

  it("places Appearance below Get full access and keeps the menu open when it changes", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const menu = screen.getByRole("dialog", { name: "Game navigation" });
    const appearance = within(menu).getByRole("region", { name: "Appearance" });
    const picker = within(appearance).getByRole("radiogroup", { name: "Theme" });
    const dark = within(picker).getByRole("radio", { name: "Dark" });
    const system = within(picker).getByRole("radio", { name: "System" });
    const upgrade = within(menu).getByRole("link", { name: "Get full access" });
    const privacy = within(menu).getByRole("link", { name: "Privacy" });

    expect(system).toHaveAttribute("aria-checked", "true");
    expect(upgrade.nextElementSibling).toBe(appearance);
    expect(appearance.nextElementSibling).toContainElement(privacy);

    await user.click(dark);

    expect(dark).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(screen.getByRole("dialog", { name: "Game navigation" })).toBeInTheDocument();

    await user.keyboard("{ArrowRight}");

    expect(system).toHaveAttribute("aria-checked", "true");
  });

  it("offers a local Force Pro toggle in development", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const terms = screen.getByRole("link", { name: "Terms" });
    const debug = screen.getByRole("button", { name: "Debug" });
    expect(terms.nextElementSibling).toBe(debug);
    expect(screen.queryByRole("checkbox", { name: "Force Pro access" })).not.toBeInTheDocument();
    await user.click(debug);

    const dialog = screen.getByRole("dialog", { name: "Debug" });
    expect(screen.queryByRole("dialog", { name: "Game navigation" })).not.toBeInTheDocument();
    const close = within(dialog).getByRole("button", { name: "Close Debug" });
    expect(close).toHaveFocus();
    const toggle = within(dialog).getByRole("checkbox", { name: "Force Pro access" });
    expect(toggle).not.toBeChecked();
    expect(screen.getByText("Local browser only. This does not change the account subscription.")).toBeInTheDocument();

    await user.click(toggle);

    expect(testAuth.value.setDebugProOverride).toHaveBeenCalledWith(true);
    await user.tab();
    expect(close).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(debug).toHaveFocus();
    expect(dialog).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(document.body.style.overflow).toBe("");
  });

  it("hides the Debug button in production", async () => {
    vi.stubEnv("DEV", false);
    try {
      const user = userEvent.setup();
      renderMenu();
      await user.click(screen.getByRole("button", { name: "Open game menu" }));
      expect(screen.queryByRole("button", { name: "Debug" })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("shows separate Stats and Sign in links to guests without account actions", async () => {
    const user = userEvent.setup();
    testAuth.value.user = null;
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    expect(screen.queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete Account" })).not.toBeInTheDocument();
    const stats = screen.getByRole("link", { name: "Stats" });
    expect(screen.queryByRole("link", { name: "Your Account" })).not.toBeInTheDocument();
    const signInLink = screen.getByRole("link", { name: "Sign in" });
    expect(stats).toHaveAttribute("href", "/stats");
    expect(stats).toHaveClass("bw-menu-link", "bw-menu-link--primary", "bw-menu-auth");
    expect(signInLink).toHaveClass("bw-menu-link--primary");
    expect(signInLink).toHaveAttribute("href", "/sign-in");
    const upgrade = screen.getByRole("link", { name: "Get full access" });
    expect(upgrade).toHaveAttribute("href", "/pro");
    expect(upgrade).toHaveClass("bw-menu-upgrade");
    expect(stats.compareDocumentPosition(signInLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(signInLink.compareDocumentPosition(upgrade) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Debug" }));
    expect(screen.getByRole("checkbox", { name: "Force Pro access" })).toBeDisabled();
    expect(screen.getByText("Sign in with a test account to play protected games.")).toBeInTheDocument();
  });

  it("locks the page at its current position until the menu closes", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 184 });
    document.body.style.overflow = "clip";
    document.body.style.width = "calc(100% - 12px)";
    const { unmount } = renderMenu();

    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    expect(document.body.style).toMatchObject({
      left: "0px",
      overflow: "hidden",
      position: "fixed",
      right: "0px",
      top: "-184px",
      width: "100%"
    });

    await user.click(screen.getByRole("button", { name: "Close game menu" }));

    expect(document.body.style.overflow).toBe("clip");
    expect(document.body.style.width).toBe("calc(100% - 12px)");
    expect(document.body.style.position).toBe("");
    expect(scrollTo).toHaveBeenCalledWith(0, 184);
    unmount();
    scrollTo.mockRestore();
  });

  it("resets the menu links to the top every time the menu opens", async () => {
    const user = userEvent.setup();
    const scrollTopSetter = vi.spyOn(Element.prototype, "scrollTop", "set");

    try {
      renderMenu();
      await user.click(screen.getByRole("button", { name: "Open game menu" }));
      expect(scrollTopSetter).toHaveBeenCalledWith(0);

      const links = screen.getByRole("navigation", { name: "Game navigation links" });
      links.scrollTop = 180;
      await user.click(screen.getByRole("button", { name: "Close game menu" }));

      const callsBeforeReopening = scrollTopSetter.mock.calls.length;
      await user.click(screen.getByRole("button", { name: "Open game menu" }));

      expect(scrollTopSetter).toHaveBeenCalledTimes(callsBeforeReopening + 1);
      expect(scrollTopSetter).toHaveBeenLastCalledWith(0);
      expect(screen.getByRole("navigation", { name: "Game navigation links" }).scrollTop).toBe(0);
    } finally {
      scrollTopSetter.mockRestore();
    }
  });

  it.each([
    { controlled: false, path: "/info", link: "Info" },
    { controlled: true, path: "/backword", link: "Backword" }
  ])("dismisses the $link menu link on its current page (controlled: $controlled)", async ({ controlled, path, link }) => {
    const user = userEvent.setup();
    renderMenu(path, controlled);

    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    await user.click(screen.getByRole("link", { name: link }));

    expect(screen.queryByRole("dialog", { name: "Game navigation" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open game menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("restores page scrolling when an open menu unmounts", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 72 });
    const { unmount } = renderMenu();

    await user.click(screen.getByRole("button", { name: "Open game menu" }));
    unmount();

    expect(document.body.style.position).toBe("");
    expect(document.body.style.overflow).toBe("");
    expect(scrollTo).toHaveBeenCalledWith(0, 72);
    scrollTo.mockRestore();
  });

  it("layers the open menu outside game content and above other overlays", async () => {
    const user = userEvent.setup();
    const { container } = renderMenu();

    await user.click(screen.getByRole("button", { name: "Open game menu" }));

    const backdrop = screen.getByRole("dialog", { name: "Game navigation" }).parentElement;
    expect(backdrop).toHaveClass("bw-menu-backdrop");
    expect(backdrop?.parentElement).toBe(document.body);
    expect(container).not.toContainElement(backdrop);

    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const menuLayer = Number(styles.match(/\.bw-menu-backdrop \{[^}]*z-index:\s*(\d+)/)?.[1]);
    const otherLayers = [...styles.matchAll(/z-index:\s*(\d+)/g)]
      .map((match) => Number(match[1]))
      .filter((layer) => layer !== menuLayer);
    expect(menuLayer).toBeGreaterThan(Math.max(...otherLayers));
  });

  it("keeps the menu button at the top of the page so it scrolls away", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.bw-game-menu \{[^}]*position: absolute;[^}]*top: max\(8px, env\(safe-area-inset-top\)\)/);
  });

  it("extends the scrollable menu links to the panel edge while keeping their content inset", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.bw-menu-panel \{[^}]*--bw-menu-inline-end: 24px;[^}]*padding-inline: 24px var\(--bw-menu-inline-end\);/);
    expect(styles).toMatch(/\.bw-menu-links \{[^}]*margin-inline-end: calc\(0px - var\(--bw-menu-inline-end\)\);[^}]*padding-inline-end: var\(--bw-menu-inline-end\);[^}]*overflow-y: auto[^}]*overscroll-behavior: contain/);
  });

  it("defines the phone menu as a full viewport overlay with a larger close control", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/@media \(max-width: 680px\), \(max-height: 500px\) and \(hover: none\) and \(pointer: coarse\) and \(orientation: landscape\) \{/);
    expect(styles).toMatch(/\.bw-menu-panel \{[^}]*width: 100vw[^}]*height: 100svh[^}]*height: 100dvh[^}]*border-radius: 0[^}]*box-shadow: none/);
    expect(styles).toMatch(/\.bw-menu-panel \{[^}]*--bw-menu-inline-end: max\(24px, env\(safe-area-inset-right\)\);/);
    expect(styles).toMatch(/\.bw-menu-close \{ width: 48px; height: 48px; font-size: 28px; \}/);
  });
});
