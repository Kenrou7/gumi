import { useSyncExternalStore } from 'react';

/**
 * "Offer push" requests. Booking screens call `offerPushAfterBooking()` once a reservation went
 * through; the host (PushHost) decides whether the device can and should be asked. A counter, not
 * a flag, so a second booking in a row is a new request.
 */
let requests = 0;
const listeners = new Set<() => void>();

export function offerPushAfterBooking(): void {
  requests += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePushOfferRequests(): number {
  return useSyncExternalStore(
    subscribe,
    () => requests,
    () => 0,
  );
}
