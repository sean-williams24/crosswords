import { useEffect, useState } from "react";
import { cachedDeduceProgress, cachedDeducePuzzle, loadDeducePuzzle, retryPreviousDeduceSaves, syncDeduceProgress, type DeduceProgress, type DeducePuzzle } from "./daily";

type DeduceDay = {
  puzzle: DeducePuzzle | null;
  progress: DeduceProgress | null;
  status: "loading" | "ready" | "unavailable" | "offline";
};

export function useDeduceDay(account: string | undefined, date: string): DeduceDay {
  const scope = `${account ?? "guest"}:${date}`;
  const [loaded, setLoaded] = useState<(DeduceDay & { scope: string }) | null>(null);
  const puzzle = cachedDeducePuzzle(date);
  const progress = cachedDeduceProgress(account, date);
  const cached: DeduceDay = { puzzle, progress, status: puzzle ? "ready" : "loading" };

  useEffect(() => {
    let active = true;
    let request: AbortController | null = null;

    async function refresh() {
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const puzzle = await loadDeducePuzzle(date, current.signal);
        if (!active || request !== current) return;
        setLoaded({ scope, puzzle, progress: cachedDeduceProgress(account, date), status: puzzle ? "ready" : "unavailable" });
        if (!account) return;
        void retryPreviousDeduceSaves(account, date);
        if (!puzzle) return;
        const progress = await syncDeduceProgress(account, date);
        if (active && request === current) setLoaded({ scope, puzzle, progress, status: "ready" });
      } catch {
        if (!active || request !== current) return;
        const puzzle = cachedDeducePuzzle(date);
        setLoaded({ scope, puzzle, progress: cachedDeduceProgress(account, date), status: puzzle ? "ready" : "offline" });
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
