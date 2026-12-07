import { useEffect, useMemo, useState } from "react";
import { cachedDeduceHistory, deduceHistoryChanged, refreshDeduceHistory } from "./daily";

export function useDeduceHistory(account: string | undefined, today: string, enabled = true) {
  const [revision, setRevision] = useState(0);
  const history = useMemo(() => enabled ? cachedDeduceHistory(account) : [], [account, enabled, revision, today]);
  useEffect(() => {
    if (!enabled) return;
    let request: AbortController | undefined;
    const update = () => setRevision((previous) => previous + 1);
    const refresh = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      void refreshDeduceHistory(account, today, current.signal).then(() => {
        if (!current.signal.aborted) update();
      }).catch(() => undefined);
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener(deduceHistoryChanged, update);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener(deduceHistoryChanged, update);
    };
  }, [account, enabled, today]);
  return history;
}
