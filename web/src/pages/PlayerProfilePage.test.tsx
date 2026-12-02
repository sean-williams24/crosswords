import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const testAuth = vi.hoisted(() => ({
  value: {
    ready: true,
    user: { id: "player-1", email: "player@example.com" } as { id: string; email: string } | null,
    entitlement: { isPro: true, expiresAt: null, provider: "apple" } as { isPro: boolean; expiresAt: string | null; provider?: "apple" | "stripe" } | null,
    entitlementWarning: null as string | null,
    refreshEntitlement: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    deleteAccount: vi.fn().mockResolvedValue({ hasApplePurchase: true, hasStripeSubscription: false }),
    finishAccountDeletion: vi.fn().mockResolvedValue(undefined)
  }
}));
const sync = vi.hoisted(() => ({
  fetchCloudProgress: vi.fn(),
  refreshAccountProgress: vi.fn().mockResolvedValue(undefined)
}));

vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => testAuth.value }));
vi.mock("../features/sync/progressSync", () => ({
  midwordCloudRecord: (progress: { date: string; releaseDateScore: number }) => ({ release_date: progress.date, release_score: progress.releaseDateScore, payload: progress }),
  anagramCloudRecord: (progress: { date: string }) => ({ release_date: progress.date, release_score: 0, payload: progress }),
  backwordCloudRecord: (progress: { date: string }) => ({ release_date: progress.date, release_score: 0, payload: progress }),
  crosswordCloudRecord: (progress: unknown) => progress,
  fetchCloudProgress: sync.fetchCloudProgress,
  flushSyncQueue: async () => true,
  refreshAccountProgress: sync.refreshAccountProgress
}));

import { PlayerProfilePage } from "./PlayerProfilePage";

function renderPage() {
  return render(<MemoryRouter initialEntries={["/player-profile"]}><Routes>
    <Route path="/player-profile" element={<PlayerProfilePage />} />
    <Route path="/sign-in" element={<h1>Sign in</h1>} />
    <Route path="/" element={<h1>Home</h1>} />
  </Routes></MemoryRouter>);
}

describe("PlayerProfilePage", () => {
  beforeEach(() => {
    localStorage.clear();
    sync.fetchCloudProgress.mockClear();
    sync.refreshAccountProgress.mockClear();
    testAuth.value = {
      ready: true,
      user: { id: "player-1", email: "player@example.com" },
      entitlement: { isPro: true, expiresAt: null, provider: "apple" },
      entitlementWarning: null,
      refreshEntitlement: vi.fn().mockResolvedValue(undefined),
      signOut: vi.fn().mockResolvedValue(undefined),
      deleteAccount: vi.fn().mockResolvedValue({ hasApplePurchase: true, hasStripeSubscription: false }),
      finishAccountDeletion: vi.fn().mockImplementation(async () => { testAuth.value.user = null; })
    };
    sync.fetchCloudProgress.mockResolvedValue([]);
    sync.refreshAccountProgress.mockReset().mockResolvedValue(undefined);
  });

  it("links active Stripe subscribers to Link to manage their web subscription", () => {
    testAuth.value.entitlement = { isPro: true, expiresAt: null, provider: "stripe" };
    renderPage();

    expect(screen.getByRole("link", { name: /Manage web subscription through Link/ })).toHaveAttribute("href", "https://link.com");
    expect(screen.getByRole("link", { name: /Manage web subscription through Link/ })).toHaveAttribute("target", "_blank");
  });

  it("signs out from the profile and returns Home", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Sign Out" }));

    expect(testAuth.value.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  });

  it("shows Apple-specific deletion information only for an Apple purchase, then returns the player to sign in", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPage();
    await user.click(screen.getAllByRole("button", { name: "Delete Account" })[0]);

    expect(testAuth.value.deleteAccount).toHaveBeenCalledOnce();
    const confirmation = await screen.findByRole("dialog", { name: "Your Intervls account has been deleted" });
    expect(confirmation).toHaveTextContent("Deleted from Intervls");
    expect(confirmation).toHaveTextContent("Not deleted");
    expect(confirmation).toHaveTextContent("An Apple subscription was not cancelled");
    expect(confirmation).toHaveTextContent("Your Apple purchase record");
    expect(confirmation).not.toHaveTextContent("Stripe retains legally required billing records");
    expect(testAuth.value.finishAccountDeletion).not.toHaveBeenCalled();

    await user.click(within(confirmation).getByRole("button", { name: "Continue to sign in" }));

    expect(testAuth.value.finishAccountDeletion).toHaveBeenCalledOnce();
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows Stripe-specific deletion information without implying an Apple purchase", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    testAuth.value.deleteAccount.mockResolvedValue({ hasApplePurchase: false, hasStripeSubscription: true });
    renderPage();

    await user.click(screen.getAllByRole("button", { name: "Delete Account" })[0]);

    const confirmation = await screen.findByRole("dialog", { name: "Your Intervls account has been deleted" });
    expect(confirmation).toHaveTextContent("Stripe retains legally required billing records");
    expect(confirmation).not.toHaveTextContent("Apple subscription");
    expect(confirmation).not.toHaveTextContent("Apple purchase record");
  });

  it("shows safe account refresh copy instead of a server error", async () => {
    sync.refreshAccountProgress.mockRejectedValueOnce(new Error("Cloud unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't refresh your account right now.");
    expect(screen.getByRole("alert")).not.toHaveTextContent("Cloud unavailable");
  });

  it("shows an entitlement warning only in the signed-in profile", () => {
    testAuth.value.entitlementWarning = "We couldn't check account-linked Pro access right now. Please try again later.";
    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent("account-linked Pro access");
  });

  it("compensates for transparent padding around the Pro logo", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.player-profile__pro-logo\s*\{[^}]*\bmargin-right:\s*-14px/);
    expect(styles).toMatch(/\.player-profile__pro-logo\s*\{[^}]*\bmargin-left:\s*-14px/);
  });

  it("pins the profile footer to the viewport bottom when content is short", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.player-page > footer\s*\{[^}]*\bmargin-top:\s*auto/);
  });

  it("centres the standard profile button labels and uses the same rounded corners for Delete Account", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.player-page__button\s*\{[^}]*\bborder-radius:\s*9px[^}]*\btext-align:\s*center/);
    expect(styles).toMatch(/\.player-profile__delete-account\s*\{[^}]*\bborder-radius:\s*9px/);
  });

  it("tightens the mobile profile header beneath its title", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/@media \(max-width: 680px\)\s*\{[\s\S]*?\.home-dashboard__header\.player-page__header\s*\{[^}]*\bmin-height:\s*92px/);
  });

  it("shows bullets in both account-deletion summary lists", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");

    expect(styles).toMatch(/\.account-deletion-confirmation ul\s*\{[^}]*\blist-style:\s*disc/);
  });
  it("shows account details and sync controls on their own page", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole("heading", { name: "Your Account" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Overall rating")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "LAST 14 DAYS" })).not.toBeInTheDocument();
    const account = screen.getByRole("region", { name: "Account summary" });
    const syncButton = within(account).getByRole("button", { name: /player@example.com/ });
    expect(within(account).getByText("is active for this account").closest("p")?.querySelector("img"))
      .toHaveAttribute("src", "/brand/backword-pro.png");
    expect(screen.queryByRole("link", { name: /Manage web subscription through Link/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Account" })).toBeInTheDocument();

    await waitFor(() => expect(syncButton).toBeEnabled());
    await user.click(syncButton);
    await waitFor(() => expect(sync.refreshAccountProgress).toHaveBeenCalledTimes(10));
    expect(testAuth.value.refreshEntitlement).toHaveBeenCalledTimes(2);
    expect(sync.refreshAccountProgress.mock.calls.map(([, game]) => game)).toContain("weekly_crossword");
    expect(sync.fetchCloudProgress).not.toHaveBeenCalled();
  });

  it("releases the game sync indicator while the Pro check is still pending", async () => {
    testAuth.value.refreshEntitlement.mockReturnValue(new Promise(() => {}));
    let finishGames!: () => void;
    sync.refreshAccountProgress.mockReturnValue(new Promise<void>((resolve) => { finishGames = resolve; }));
    renderPage();

    const account = screen.getByRole("region", { name: "Account summary" });
    const syncButton = within(account).getByRole("button", { name: /player@example.com/ });
    await waitFor(() => expect(sync.refreshAccountProgress).toHaveBeenCalledTimes(5));
    expect(syncButton).toHaveTextContent("Syncing your games…");
    expect(syncButton).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeEnabled();

    finishGames();
    await waitFor(() => expect(syncButton).toBeEnabled());
    expect(testAuth.value.refreshEntitlement).toHaveBeenCalledOnce();
  });

  it("redirects a guest opening the profile directly to sign in", async () => {
    testAuth.value.user = null;
    renderPage();

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Account summary" })).not.toBeInTheDocument();
    expect(sync.refreshAccountProgress).not.toHaveBeenCalled();
  });
});
