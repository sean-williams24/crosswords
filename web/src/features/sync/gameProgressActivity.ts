import type { CloudGameType } from "./progressSync";

export type GameProgressScope = { userId: string; gameType: CloudGameType; contentKey: string };
type GameProgressObserver = { hasEdited: () => boolean; reload: () => void };

const observers = new Map<string, Set<GameProgressObserver>>();
const scopeKey = ({ userId, gameType, contentKey }: GameProgressScope) => JSON.stringify([userId, gameType, contentKey]);

export function observeGameProgress(scope: GameProgressScope, observer: GameProgressObserver) {
  const key = scopeKey(scope);
  const active = observers.get(key) ?? new Set();
  observers.set(key, active);
  active.add(observer);
  return () => {
    active.delete(observer);
    if (active.size === 0) observers.delete(key);
  };
}

export function canRestoreGameProgress(scope: GameProgressScope) {
  return !Array.from(observers.get(scopeKey(scope)) ?? []).some((observer) => observer.hasEdited());
}

export function gameProgressRestored(scope: GameProgressScope) {
  observers.get(scopeKey(scope))?.forEach((observer) => observer.reload());
}
