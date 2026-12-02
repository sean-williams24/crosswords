import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { refreshOpenedGame } from "../profile/refreshPlayerProgress";
import { canRestoreGameProgress, observeGameProgress } from "./gameProgressActivity";
import type { CloudGameType } from "./progressSync";

export function useGameProgressRefresh(
  userId: string | undefined, gameType: CloudGameType, contentKey: string | undefined, reload: () => void
) {
  const scope = useMemo(() => userId && contentKey ? { userId, gameType, contentKey } : null, [userId, gameType, contentKey]);
  const editedScope = useRef<typeof scope>(null);
  const reloadRef = useRef(reload);
  const [syncError, setSyncError] = useState("");
  const markEdited = useCallback(() => { editedScope.current = scope; }, [scope]);

  useLayoutEffect(() => { reloadRef.current = reload; }, [reload]);
  useLayoutEffect(() => {
    if (!scope) return;
    return observeGameProgress(scope, {
      hasEdited: () => editedScope.current === scope,
      reload: () => reloadRef.current()
    });
  }, [scope]);

  useEffect(() => {
    setSyncError("");
    if (!scope) return;
    const controller = new AbortController();
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || !canRestoreGameProgress(scope) || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        await refreshOpenedGame(scope, controller.signal);
        if (!controller.signal.aborted) setSyncError("");
      } catch {
        if (!controller.signal.aborted) setSyncError("Your saved progress will sync when the connection is restored.");
      } finally {
        refreshing = false;
      }
    };

    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope]);
  return { markEdited, syncError };
}
