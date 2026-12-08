import { useEffect, useMemo, useState } from "react";
import { cachedDecifrHistory, decifrHistoryChanged, refreshDecifrHistory } from "./daily";

export function useDecifrHistory(account: string | undefined, today: string, enabled = true) {
  const [revision, setRevision] = useState(0);
  const history = useMemo(() => enabled ? cachedDecifrHistory(account) : [], [account, enabled, revision, today]);
  useEffect(() => {
    if (!enabled) return;
    let request: AbortController | undefined;
    const update = () => setRevision((previous) => previous + 1);
    const refresh = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      void refreshDecifrHistory(account, today, current.signal).then(() => {
        if (!current.signal.aborted) update();
      }).catch(() => undefined);
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener(decifrHistoryChanged, update);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener(decifrHistoryChanged, update);
    };
  }, [account, enabled, today]);
  return history;
}
