import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
const settings = vi.hoisted(() => ({ launched: false, notice: true, legacy: true, signedIn: false }));
vi.mock("./brand", () => ({ brand: { get launchEnabled() { return settings.launched; }, get noticeEnabled() { return settings.notice; } }, isLegacyOrigin: () => settings.legacy }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ user: settings.signedIn ? { id: "player-1" } : null }) }));
import { RebrandNotice } from "./RebrandNotice";
function show(path: string) { render(<MemoryRouter initialEntries={[path]}><RebrandNotice /></MemoryRouter>); }
beforeEach(() => { settings.launched = false; settings.notice = true; settings.legacy = true; settings.signedIn = false; });
describe("advance rebrand notice", () => {
  it("explains the guest-history reset and offers normal account sign-in", () => {
    show("/backword/2026-10-29");
    expect(screen.getByText(/Browser-only history will start fresh on Intervls/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in to sync" })).toHaveAttribute("href", "/sign-in");
  });
  it("links signed-in players to their profile", () => {
    settings.signedIn = true;
    show("/");
    expect(screen.getByRole("link", { name: "Your Account" })).toHaveAttribute("href", "/player-profile");
    expect(screen.queryByRole("link", { name: /Sign in/ })).not.toBeInTheDocument();
  });
  it("keeps the notice out of authentication callbacks", () => {
    show("/auth/callback?code=secret"); expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
  it("hides the advance notice after launch", () => {
    settings.launched = true; show("/"); expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });
});
