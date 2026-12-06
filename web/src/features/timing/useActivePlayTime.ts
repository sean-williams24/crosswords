import { useCallback, useLayoutEffect, useRef } from "react";
import { ActivePlayClock, type ActivePlayRecord, withActivePlayTime } from "./activePlay";

export function useActivePlayTime<P extends ActivePlayRecord>(
  progress: P | null,
  key: string | undefined,
  playable: boolean,
  saveCheckpoint: (next: P, previous: P) => void
) {
  const clock = useRef(new ActivePlayClock());
  const latest = useRef({ progress, saveCheckpoint });
  const enabled = playable && progress?.activePlayMilliseconds !== undefined && !progress.completedAt;

  useLayoutEffect(() => {
    if (!enabled || !key) return;
    const pause = () => {
      const elapsed = clock.current.checkpoint(undefined, true);
      const { progress: previous, saveCheckpoint: save } = latest.current;
      if (!previous) return;
      const next = withActivePlayTime(previous, elapsed);
      if (next === previous) return;
      latest.current.progress = next;
      save(next, previous);
    };
    const updateVisibility = () => {
      if (document.visibilityState === "visible") clock.current.resume();
      else pause();
    };
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", updateVisibility);
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", updateVisibility);
      pause();
    };
  }, [enabled, key]);

  useLayoutEffect(() => {
    latest.current = { progress, saveCheckpoint };
  }, [progress, saveCheckpoint]);

  const read = useCallback((current: P) => withActivePlayTime(current, clock.current.elapsed()), []);
  const measure = useCallback((current: P) => {
    const now = Math.floor(performance.now());
    return {
      progress: withActivePlayTime(current, clock.current.elapsed(now)),
      commit(next: P) {
        clock.current.checkpoint(now);
        latest.current.progress = next;
      }
    };
  }, []);
  return { read, measure };
}
