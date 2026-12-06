export type ActivePlayRecord = {
  activePlayMilliseconds?: number;
  completedAt: string | null;
};

export function isValidActivePlayTime(value: unknown): boolean {
  return value === undefined || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
}

/** Competing saves are cumulative snapshots and can contain overlapping play. */
export function mergeActivePlayTime(a: number | undefined, b: number | undefined): number | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return Math.max(a, b);
}

export class ActivePlayClock {
  private anchor: number | undefined;

  resume(now = Math.floor(performance.now())) {
    this.anchor ??= now;
  }

  elapsed(now = Math.floor(performance.now())) {
    return this.anchor === undefined ? 0 : Math.max(0, now - this.anchor);
  }

  checkpoint(now = Math.floor(performance.now()), pausing = false) {
    const elapsed = this.elapsed(now);
    if (pausing) this.anchor = undefined;
    else if (this.anchor !== undefined) this.anchor = now;
    return elapsed;
  }
}

export function withActivePlayTime<P extends ActivePlayRecord>(progress: P, milliseconds: number): P {
  if (progress.completedAt || progress.activePlayMilliseconds === undefined || milliseconds === 0) return progress;
  return { ...progress, activePlayMilliseconds: progress.activePlayMilliseconds + milliseconds };
}
