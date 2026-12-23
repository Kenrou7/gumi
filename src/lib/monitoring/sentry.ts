import * as Sentry from '@sentry/react-native';

import { scrubEvent } from './scrub';

/** Reads `EXPO_PUBLIC_SENTRY_DSN` (Metro only inlines the literal `process.env.EXPO_PUBLIC_*`). */
export function sentryDsn(): string | undefined {
  return process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() || undefined;
}

let enabled = false;

/**
 * Starts error reporting (Sentry, EU region: the DSN's host decides). Without the DSN variable
 * it does nothing, so local development and CI never send anything.
 */
export function initMonitoring(): void {
  const dsn = sentryDsn();
  if (!dsn || enabled) return;
  Sentry.init({
    dsn,
    // One Sentry project for both sites: dev and production are told apart by environment.
    environment: process.env.EXPO_PUBLIC_ENV || 'local',
    release: process.env.EXPO_PUBLIC_APP_COMMIT || undefined,
    sendDefaultPii: false,
    // Errors only: no performance traces, session replay or user feedback widgets.
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
  enabled = true;
}

/** Tags reports with the account id only (never email or name); `null` on sign-out. */
export function setMonitoringUser(userId: string | null): void {
  if (!enabled) return;
  Sentry.setUser(userId ? { id: userId } : null);
}

/** Reports an error that the UI caught and handled but that should still reach us. */
export function reportError(error: unknown): void {
  if (!enabled) return;
  Sentry.captureException(error);
}
