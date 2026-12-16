import { useSyncExternalStore } from 'react';

/** A one-shot message for the sign-in screen, set when the app signs someone out on its own. */
let notice: string | null = null;
const listeners = new Set<() => void>();

export const SESSION_ENDED_NOTICE = 'Se cerró tu sesión. Ingresá de nuevo para seguir.';

export function setSessionNotice(message: string | null): void {
  notice = message;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSessionNotice(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => notice,
    () => notice,
  );
}
