import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  value: {
    ready: true,
    entitlementReady: true,
    user: { id: "player-1", email: "player@example.com" } as { id: string; email: string } | null,
    entitlement: { isPro: false, expiresAt: null, provider: null, cancelAtPeriodEnd: false, hasUsedTrial: false } as { isPro: boolean; expiresAt: string | null; provider: "apple" | "stripe" | null; cancelAtPeriodEnd: boolean; hasUsedTrial: boolean } | null,
    refreshEntitlement: vi.fn().mockResolvedValue(undefined)
  }
}));
const billing = vi.hoisted(() => ({
  startStripeCheckout: vi.fn().mockResolvedValue(undefined)
}));
const analytics = vi.hoisted(() => ({
  track: vi.fn()
}));

vi.mock("../features/auth/AuthProvider", () => ({ useAuth: () => auth.value }));
vi.mock("../features/pro/billing", () => billing);
vi.mock("../features/analytics/AnalyticsProvider", () => ({ useAnalytics: () => analytics }));
vi.mock("../features/backword/components/GameMenu", () => ({ GameMenu: () => <span /> }));
vi.mock("../components/Footer", () => ({ Footer: () => <footer /> }));

import { ProPage } from "./ProPage";

function renderPage(entry = "/pro") {
  return render(<MemoryRouter initialEntries={[entry]}><Routes>
    <Route element={<ProPage />} path="/pro" />
    <Route element={<SignInDestination />} path="/sign-in" />
  </Routes></MemoryRouter>);
}

function SignInDestination() {
  const { state } = useLocation();
  return <p>Sign in: {(state as { returnTo?: string } | null)?.returnTo}</p>;
}

describe("ProPage", () => {
  beforeEach(() => {
    auth.value = {
      ready: true,
      entitlementReady: true,
      user: { id: "player-1", email: "player@example.com" },
      entitlement: { isPro: false, expiresAt: null, provider: null, cancelAtPeriodEnd: false, hasUsedTrial: false },
      refreshEntitlement: vi.fn().mockResolvedValue(undefined)
    };
    billing.startStripeCheckout.mockClear();
    analytics.track.mockClear();
  });

  it("shows the archive benefit before the premium crossword benefit", () => {
    renderPage();
    const benefits = within(screen.getByRole("list", { name: "Included with Intervls Pro" }));
    const cards = benefits.getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole("heading", { name: "Every puzzle, on demand" })).toBeInTheDocument();
    expect(within(cards[1]).getByRole("heading", { name: "The 13 x 13 crossword" })).toBeInTheDocument();
    expect(screen.queryByText(/ad-free|without ads|More room to focus/i)).not.toBeInTheDocument();
  });

  it("shows plans to guests and sends the trial action through account sign-in", async () => {
    const user = userEvent.setup();
    auth.value.user = null;
    renderPage("/pro?return_to=%2Fweekly-crossword");

    expect(screen.getByRole("link", { name: "Intervls home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("list", { name: "Included with Intervls Pro" })).toBeInTheDocument();
    expect(screen.getByText("Unlock Pro on the web and iOS with one Intervls account.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start 7-day free trial" })).toBeInTheDocument();
    expect(screen.getByText("Or")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
    expect(screen.getByRole("heading", { name: "The 13 x 13 crossword" })).toBeInTheDocument();
    expect(screen.getByText(/complete archive for Backword, Midword, Anagram and both crosswords/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Annual/i })).toHaveTextContent("£8.99");
    expect(screen.getByRole("button", { name: /Annual/i })).toHaveTextContent("Save 50%");

    await user.click(screen.getByRole("button", { name: "Start 7-day free trial" }));

    expect(screen.getByText("Sign in: /pro?return_to=%2Fweekly-crossword")).toBeInTheDocument();
    expect(analytics.track).toHaveBeenCalledWith({ name: "pro_sign_in_required", parameters: { entry_point: "weekly_crossword" } });
  });

  it("starts the selected secure Stripe Checkout plan", async () => {
    const user = userEvent.setup();
    renderPage("/pro?return_to=%2Fweekly-crossword");

    expect(screen.getByRole("button", { name: "Start 7-day free trial" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Monthly/i }));
    await user.click(screen.getByRole("button", { name: "Start 7-day free trial" }));

    expect(billing.startStripeCheckout).toHaveBeenCalledWith("monthly", "/weekly-crossword");
    expect(analytics.track).toHaveBeenCalledWith({ name: "pro_plan_selected", parameters: { plan: "monthly" } });
    expect(analytics.track).toHaveBeenCalledWith({ name: "stripe_checkout_started", parameters: { plan: "monthly", trial_eligible: "yes" } });
  });

  it("shows active Stripe subscribers where Link manages their subscription", () => {
    auth.value.entitlement = { isPro: true, expiresAt: "2026-10-01T00:00:00.000Z", provider: "stripe", cancelAtPeriodEnd: false, hasUsedTrial: true };
    renderPage();

    expect(screen.queryByRole("button", { name: "Start 7-day free trial" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Link" })).toHaveAttribute("href", "https://link.com");
    expect(screen.getByRole("link", { name: "Lets play" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Lets play" }).compareDocumentPosition(screen.getByText(/Your web subscription is managed through/i))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("changes a previous trial-holder's CTA to a paid subscription", () => {
    auth.value.entitlement = { isPro: false, expiresAt: null, provider: "stripe", cancelAtPeriodEnd: false, hasUsedTrial: true };
    renderPage();

    expect(screen.getByRole("button", { name: "Subscribe now" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start 7-day free trial" })).not.toBeInTheDocument();
    expect(screen.getByText(/Your selected plan renews automatically/i)).toBeInTheDocument();
  });

  it("records only a grouped failure reason when checkout cannot start", async () => {
    const user = userEvent.setup();
    billing.startStripeCheckout.mockRejectedValueOnce(new Error("Failed to fetch Stripe session cs_secret_value"));
    renderPage();

    await user.click(screen.getByRole("button", { name: "Start 7-day free trial" }));

    expect(analytics.track).toHaveBeenCalledWith({ name: "stripe_checkout_start_failed", parameters: { plan: "annual", reason: "network" } });
    expect(JSON.stringify(analytics.track.mock.calls)).not.toContain("cs_secret_value");
  });
});
