import { useEffect, useState } from "react";
import { cachedDecifrProgress, cachedDecifrPuzzle, loadDecifrPuzzle, retryPreviousDecifrSaves, syncDecifrProgress, type DecifrProgress, type DecifrPuzzle } from "./daily";

type DecifrDay = {
  puzzle: DecifrPuzzle | null;
  progress: DecifrProgress | null;
  status: "loading" | "ready" | "unavailable" | "offline";
};

export function useDecifrDay(account: string | undefined, date: string): DecifrDay {
  const scope = `${account ?? "guest"}:${date}`;
  const [loaded, setLoaded] = useState<(DecifrDay & { scope: string }) | null>(null);
  const puzzle = cachedDecifrPuzzle(date);
  const progress = cachedDecifrProgress(account, date);
  const cached: DecifrDay = { puzzle, progress, status: puzzle ? "ready" : "loading" };

  useEffect(() => {
    let active = true;
    let request: AbortController | null = null;

    async function refresh() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const puzzle = await loadDecifrPuzzle(date, current.signal);
        if (!active || request !== current) return;
        setLoaded({ scope, puzzle, progress: cachedDecifrProgress(account, date), status: puzzle ? "ready" : "unavailable" });
        if (!account) return;
        void retryPreviousDecifrSaves(account, date);
        if (!puzzle) return;
        const progress = await syncDecifrProgress(account, date);
        if (active && request === current) setLoaded({ scope, puzzle, progress, status: "ready" });
      } catch {
        if (!active || request !== current) return;
        const puzzle = cachedDecifrPuzzle(date);
        setLoaded({ scope, puzzle, progress: cachedDecifrProgress(account, date), status: puzzle ? "ready" : "offline" });
      }
    }

    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", handleVisibility);
    function handleVisibility() {
      if (document.visibilityState === "visible") void refresh();
    }
    return () => {
      active = false;
      request?.abort();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [account, date, scope]);

  return loaded?.scope === scope ? loaded : cached;
}
