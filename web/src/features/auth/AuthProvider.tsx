import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Provider, Session, User } from "@supabase/supabase-js";
import { supabase, supabaseConfigurationError } from "../../lib/supabase";
import { flushSyncQueue } from "../sync/progressSync";
import { canMigrateGuestProgress } from "../sync/guestMigration";
import { syncPlayerProgress } from "../profile/refreshPlayerProgress";
import { entitlementWarning as entitlementWarningMessage } from "./authErrorPresentation";
import { accountDeletionSummaryFromResponse, type AccountDeletionSummary } from "./accountDeletionSummary";
import { applyDebugProOverride, isDebugProOverrideAvailable, readDebugProOverride, writeDebugProOverride } from "./debugProOverride";
import { noProEntitlement, type ProEntitlement } from "./proEntitlement";

export type { ProEntitlement } from "./proEntitlement";

type InFlightEntitlementRefresh = {
  sessionKey: string;
  promise: Promise<void>;
};

type AuthContextValue = {
  ready: boolean;
  entitlementReady: boolean;
  user: User | null;
  session: Session | null;
  entitlement: ProEntitlement | null;
  entitlementWarning: string | null;
  debugProOverrideAvailable: boolean;
  debugProOverrideActive: boolean;
  setDebugProOverride: (enabled: boolean) => void;
  signIn: (provider: Extract<Provider, "apple">, returnTo: string) => Promise<void>;
  signInWithGoogle: (idToken: string, returnTo: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<AccountDeletionSummary>;
  finishAccountDeletion: () => Promise<void>;
  accountDeletionNotice: boolean;
  acknowledgeAccountDeletion: () => void;
  validateAccountSession: () => Promise<void>;
  refreshEntitlement: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const returnToKey = "backword:web:auth:return-to";
const debugProOverrideAvailable = isDebugProOverrideAvailable();
const guestAuth: AuthContextValue = {
  ready: true,
  entitlementReady: true,
  user: null,
  session: null,
  entitlement: null,
  entitlementWarning: null,
  debugProOverrideAvailable: false,
  debugProOverrideActive: false,
  setDebugProOverride: () => undefined,
  signIn: async () => { throw new Error(supabaseConfigurationError); },
  signInWithGoogle: async () => { throw new Error(supabaseConfigurationError); },
  signOut: async () => undefined,
  deleteAccount: async () => { throw new Error(supabaseConfigurationError); },
  finishAccountDeletion: async () => undefined,
  accountDeletionNotice: false,
  acknowledgeAccountDeletion: () => undefined,
  validateAccountSession: async () => undefined,
  refreshEntitlement: async () => undefined
};

function safeReturnTo(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function requiresLocalSignOut(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const accountError = error as { code?: unknown; status?: unknown };
  return accountError.code === "user_not_found"
    || accountError.status === 401
    || accountError.status === 404;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [entitlement, setEntitlement] = useState<ProEntitlement | null>(null);
  const [entitlementReady, setEntitlementReady] = useState(false);
  const [entitlementWarning, setEntitlementWarning] = useState<string | null>(null);
  const [debugProOverrideEnabled, setDebugProOverrideEnabled] = useState(
    () => debugProOverrideAvailable && readDebugProOverride(window.localStorage)
  );
  const [accountDeletionNotice, setAccountDeletionNotice] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const entitlementRefresh = useRef<InFlightEntitlementRefresh | null>(null);
  const activeSessionKey = useRef<string | null>(null);
  activeSessionKey.current = session ? `${session.user.id}:${session.access_token ?? ""}` : null;

  const refreshEntitlement = useCallback(async () => {
    if (!supabase || !session) {
      entitlementRefresh.current = null;
      setEntitlement(null);
      setEntitlementWarning(null);
      setEntitlementReady(true);
      return;
    }
    const sessionKey = `${session.user.id}:${session.access_token ?? ""}`;
    const inFlight = entitlementRefresh.current;
    if (inFlight && inFlight.sessionKey === sessionKey) {
      return inFlight.promise;
    }

    const request = (async () => {
      const { data, error: entitlementError } = await supabase.rpc("current_user_pro_entitlement");
      if (activeSessionKey.current !== sessionKey) return;
      if (entitlementError) {
        console.error("Account entitlement refresh failed", entitlementError);
        setEntitlementWarning(entitlementWarningMessage);
        setEntitlementReady(true);
        return;
      }
      const result = Array.isArray(data) ? data[0] : data;
      setEntitlement(result ? {
        isPro: Boolean(result.is_pro),
        expiresAt: result.expires_at ?? null,
        provider: result.provider === "apple" || result.provider === "stripe" ? result.provider : null,
        cancelAtPeriodEnd: Boolean(result.cancel_at_period_end),
        hasUsedTrial: Boolean(result.has_used_trial)
      } : noProEntitlement);
      setEntitlementWarning(null);
      setEntitlementReady(true);
    })();
    entitlementRefresh.current = { sessionKey, promise: request };
    try {
      await request;
    } finally {
      if (entitlementRefresh.current?.promise === request) {
        entitlementRefresh.current = null;
      }
    }
  }, [session]);

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      return;
    }

    let active = true;
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      setSession(data.session);
      if (sessionError) console.error("Account session lookup failed", sessionError);
      setReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setEntitlementWarning(null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const validateAccountSession = useCallback(async () => {
    const client = supabase;
    if (!client || !session || isDeletingAccount) return;

    const clearUnavailableSession = () => {
      // Local sign-out clears this browser even when the deleted account can
      // no longer acknowledge Supabase's logout request.
      void client.auth.signOut({ scope: "local" }).then(({ error }) => {
        if (error) console.error("Unavailable account local sign-out failed", error);
      });
      setSession(null);
      setEntitlement(null);
      setEntitlementWarning(null);
      setAccountDeletionNotice(true);
    };
    const { data, error } = await client.auth.getUser();
    if (!error && data.user?.id === session.user.id) return;
    if (requiresLocalSignOut(error) || (!error && !data.user)) {
      clearUnavailableSession();
      return;
    }
    console.error("Account session validation failed", error);
  }, [isDeletingAccount, session?.access_token, session?.user.id]);

  useEffect(() => {
    if (!session || isDeletingAccount) return;
    const validateWhenVisible = () => {
      if (document.visibilityState === "visible") void validateAccountSession();
    };

    void validateAccountSession();
    window.addEventListener("focus", validateAccountSession);
    window.addEventListener("online", validateAccountSession);
    document.addEventListener("visibilitychange", validateWhenVisible);
    return () => {
      window.removeEventListener("focus", validateAccountSession);
      window.removeEventListener("online", validateAccountSession);
      document.removeEventListener("visibilitychange", validateWhenVisible);
    };
  }, [isDeletingAccount, session?.access_token, session?.user.id, validateAccountSession]);

  useEffect(() => {
    setEntitlementReady(false);
    void refreshEntitlement();
  }, [session?.access_token, session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;
    const retry = () => {
      if (canMigrateGuestProgress(window.localStorage, userId)) {
        void syncPlayerProgress(userId).catch((error) => console.error("Guest progress migration failed", error));
      } else {
        void flushSyncQueue(userId);
      }
    };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [session?.user.id]);

  const setDebugProOverride = useCallback((enabled: boolean) => {
    if (!debugProOverrideAvailable) return;
    writeDebugProOverride(window.localStorage, enabled);
    setDebugProOverrideEnabled(enabled);
  }, []);

  const debugProOverrideActive = Boolean(session && debugProOverrideAvailable && debugProOverrideEnabled);
  const effectiveEntitlement = useMemo(
    () => applyDebugProOverride(entitlement, debugProOverrideActive),
    [debugProOverrideActive, entitlement]
  );

  const value = useMemo<AuthContextValue>(() => ({
    ready,
    entitlementReady,
    user: session?.user ?? null,
    session,
    entitlement: effectiveEntitlement,
    entitlementWarning: supabase ? entitlementWarning : null,
    debugProOverrideAvailable,
    debugProOverrideActive,
    setDebugProOverride,
    async signIn(provider, returnTo) {
      if (!supabase) throw new Error(supabaseConfigurationError);
      sessionStorage.setItem(returnToKey, safeReturnTo(returnTo));
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` }
      });
      if (signInError) throw signInError;
    },
    async signInWithGoogle(idToken, returnTo) {
      if (!supabase) throw new Error(supabaseConfigurationError);
      sessionStorage.setItem(returnToKey, safeReturnTo(returnTo));
      const { data, error: signInError } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: idToken
      });
      if (signInError) throw signInError;
      setSession(data.session);
    },
    async signOut() {
      if (!supabase) return;
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setIsDeletingAccount(false);
      setEntitlement(null);
    },
    async deleteAccount() {
      if (!supabase) throw new Error(supabaseConfigurationError);
      setIsDeletingAccount(true);
      const { data, error: deleteError } = await supabase.functions.invoke("delete-account");
      if (deleteError) {
        setIsDeletingAccount(false);
        throw deleteError;
      }
      return accountDeletionSummaryFromResponse(data);
    },
    async finishAccountDeletion() {
      if (!supabase) return;
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
      setSession(null);
      setEntitlement(null);
      setEntitlementWarning(null);
      setIsDeletingAccount(false);
    },
    accountDeletionNotice,
    acknowledgeAccountDeletion() {
      setAccountDeletionNotice(false);
    },
    validateAccountSession,
    refreshEntitlement
  }), [ready, entitlementReady, session, effectiveEntitlement, entitlementWarning, debugProOverrideActive, setDebugProOverride, accountDeletionNotice, validateAccountSession, refreshEntitlement]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  return value ?? guestAuth;
}

export function consumeAuthReturnTo() {
  const returnTo = safeReturnTo(sessionStorage.getItem(returnToKey) ?? "/");
  sessionStorage.removeItem(returnToKey);
  return returnTo;
}
