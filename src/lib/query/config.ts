/** How often the screens in view re-read what the other side (student ↔ teacher) may have changed. */
export const LIVE_REFETCH_INTERVAL_MS = 30_000;

/**
 * Data younger than this is not re-read when a screen mounts again. Short on purpose: the
 * refresh on focus and the interval keep things current, this only avoids duplicate requests.
 */
export const QUERY_STALE_TIME_MS = 10_000;
