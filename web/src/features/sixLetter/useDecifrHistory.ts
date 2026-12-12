import { useEffect, useMemo, useState } from "react";
import { cachedDecifrHistory, decifrHistoryChanged, refreshDecifrArchiveHistory, refreshDecifrHistory } from "./daily";

type HistoryOptions = { enabled?: boolean; archiveMonth?: string };

export function useDecifrHistory(account: string | undefined, today: string, { enabled = true, archiveMonth }: HistoryOptions = {}) {
  const [revision, setRevision] = useState(0);
  const history = useMemo(() => enabled ? cachedDecifrHistory(account, archiveMonth) : [], [account, archiveMonth, enabled, revision, today]);
  useEffect(() => {
    if (!enabled) return;
    let request: AbortController | undefined;
    const update = () => setRevision((previous) => previous + 1);
    const refresh = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      const refreshHistory = archiveMonth ? refreshDecifrArchiveHistory(account, archiveMonth, current.signal)
        : refreshDecifrHistory(account, today, current.signal);
      void refreshHistory.then(() => {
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
  }, [account, archiveMonth, enabled, today]);
  return history;
}
