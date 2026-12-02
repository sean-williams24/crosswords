import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Footer } from "../components/Footer";
import { AccountDeletionConfirmationModal } from "../features/auth/AccountDeletionConfirmationModal";
import type { AccountDeletionSummary } from "../features/auth/accountDeletionSummary";
import { accountActionErrorMessage } from "../features/auth/authErrorPresentation";
import { useAuth } from "../features/auth/AuthProvider";
import { GameMenu } from "../features/backword/components/GameMenu";
import { syncPlayerProgress } from "../features/profile/refreshPlayerProgress";

export function PlayerProfilePage() {
  const auth = useAuth();
  if (!auth.ready) {
    return <main className="player-page player-page--loading">Loading your profile…</main>;
  }
  if (!auth.user) {
    return <Navigate replace state={{ returnTo: "/player-profile" }} to="/sign-in" />;
  }
  return <PlayerProfileContent key={auth.user.id} auth={auth} userId={auth.user.id} email={auth.user.email} />;
}

function PlayerProfileContent({ auth, userId, email }: {
  auth: ReturnType<typeof useAuth>;
  userId: string;
  email?: string;
}) {
  const navigate = useNavigate();
  const { entitlement, entitlementWarning, refreshEntitlement, signOut, deleteAccount, finishAccountDeletion, debugProOverrideActive } = auth;
  const [isSyncing, setIsSyncing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletionSummary, setDeletionSummary] = useState<AccountDeletionSummary | null>(null);
  const [isFinishingDeletion, setIsFinishingDeletion] = useState(false);
  const [deletionFinishError, setDeletionFinishError] = useState<string | null>(null);
  const isPro = entitlement?.isPro === true;
  const accountActionPending = isSigningOut || isDeleting;
  let proStatus = "No account-linked Pro subscription";
  if (debugProOverrideActive) {
    proStatus = "Debug Pro access is enabled locally in this browser";
  } else if (isPro) {
    proStatus = entitlement?.cancelAtPeriodEnd
      ? "is active until the end of this billing period"
      : "is active for this account";
  }

  const refreshProfile = useCallback(async () => {
    setIsSyncing(true);
    setActionError(null);
    void refreshEntitlement().catch((error) => console.error("Account Pro refresh failed", error));
    try {
      await syncPlayerProgress(userId);
    } catch (error) {
      console.error("Account profile refresh failed", error);
      setActionError(accountActionErrorMessage("refresh"));
    } finally {
      setIsSyncing(false);
    }
  }, [refreshEntitlement, userId]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  async function handleSignOut() {
    setIsSigningOut(true);
    setActionError(null);
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Account sign-out failed", error);
      setActionError(accountActionErrorMessage("signOut"));
    } finally {
      setIsSigningOut(false);
    }
  }

  async function removeAccount() {
    if (!window.confirm("Delete your Intervls account and synced progress? If you subscribed through Apple, that subscription is not cancelled. If you subscribed on the web, it will stop renewing. Pro access ends when this account is deleted.")) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      setDeletionSummary(await deleteAccount());
    } catch (error) {
      console.error("Account deletion failed", error);
      setActionError(accountActionErrorMessage("deleteAccount"));
    } finally {
      setIsDeleting(false);
    }
  }

  async function finishDeletion() {
    setIsFinishingDeletion(true);
    setDeletionFinishError(null);
    try {
      await finishAccountDeletion();
      navigate("/sign-in", { replace: true });
    } catch (error) {
      console.error("Deleted account sign-out failed", error);
      setDeletionFinishError("Your account is deleted, but we couldn't sign this browser out. Please try again.");
    } finally {
      setIsFinishingDeletion(false);
    }
  }

  return (
    <main className="player-page player-profile">
      <header className="home-dashboard__header player-page__header">
        <GameMenu />
        <h1 className="player-page__title" id="player-profile-title">Your Account</h1>
      </header>
      <section aria-labelledby="player-profile-title" className="player-page__content player-profile__content">
        <div className="player-page__card">
          <section className="player-profile__account" aria-label="Account summary">
            <button disabled={isSyncing || accountActionPending} onClick={() => void refreshProfile()} type="button">
              <span>{email ?? "Signed in"}</span>
              <small>{isSyncing ? "Syncing your games…" : "Progress and stats are synced — select to sync again"}</small>
            </button>
            <p className={isPro ? "is-active" : ""}>
              <img alt="" className="player-profile__pro-logo" src="/brand/backword-pro.png" />
              <span>{proStatus}</span>
            </p>
            {isPro && !debugProOverrideActive && entitlement?.provider === "stripe" ? (
              <a className="player-profile__subscription-management" href="https://link.com" rel="noreferrer" target="_blank">
                Manage web subscription through Link <span aria-hidden="true">↗</span>
              </a>
            ) : null}
            {actionError || entitlementWarning ? <p className="player-profile__error" role="alert">{actionError ?? entitlementWarning}</p> : null}
          </section>
          <div className="player-profile__account-controls">
            <button className="player-page__button" disabled={accountActionPending} onClick={() => void handleSignOut()} type="button">
              {isSigningOut ? "Signing Out…" : "Sign Out"}
            </button>
            <button className="player-profile__delete-account" disabled={accountActionPending} onClick={() => void removeAccount()} type="button">
              {isDeleting ? "Deleting Account…" : "Delete Account"}
            </button>
          </div>
        </div>
      </section>
      <Footer />
      {deletionSummary ? <AccountDeletionConfirmationModal error={deletionFinishError} isFinishing={isFinishingDeletion} onContinue={() => void finishDeletion()} summary={deletionSummary} /> : null}
    </main>
  );
}
