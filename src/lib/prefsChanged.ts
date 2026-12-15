import { useSyncExternalStore } from 'react';

/**
 * Device settings live in AsyncStorage, and each screen reads them once on mount. Tabs stay
 * mounted, so a change made in Ajustes would not reach them until a reload. Every save bumps this
 * counter and the hooks reload when it changes.
 */
let version = 0;
const listeners = new Set<() => void>();

export function notifyPrefsChanged(): void {
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefsVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
}
