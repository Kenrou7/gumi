import { Platform } from 'react-native';

import { scrubEvent, scrubTransaction } from './scrub';
import { tracesSampleRateFor } from './tracesRate';

/** Reads `EXPO_PUBLIC_SENTRY_DSN` (Metro only inlines the literal `process.env.EXPO_PUBLIC_*`). */
export function sentryDsn(): string | undefined {
  return process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() || undefined;
}

type SentrySdk = typeof import('@sentry/react-native');

// The SDK is ~2 MB of JS, so it is its own chunk: it loads after the first paint instead of
// weighing on every visit. Calls made while it loads wait on this promise and run in order.
let sdk: Promise<SentrySdk> | null = null;

/** On the web, waits for the browser to be idle so the SDK never competes with the first paint. */
function whenIdle(run: () => void): void {
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void, o?: object) => void })
    .requestIdleCallback;
  if (Platform.OS === 'web' && idle) idle(run, { timeout: 3000 });
  else setTimeout(run, 0);
}

async function startSdk(dsn: string): Promise<SentrySdk> {
  const [Sentry, { browserTracingIntegration }] = await Promise.all([
    import('@sentry/react-native'),
    import('@sentry/browser'),
  ]);
  Sentry.init({
    dsn,
    // One Sentry project for both sites: dev and production are told apart by environment.
    environment: process.env.EXPO_PUBLIC_ENV || 'local',
    release: process.env.EXPO_PUBLIC_APP_COMMIT || undefined,
    sendDefaultPii: false,
    // Small sample of real page loads and Supabase calls; no session replay or feedback widgets.
    tracesSampleRate: tracesSampleRateFor(process.env.EXPO_PUBLIC_ENV),
    // The web build has no tracing by default. Supabase lives on another origin, so no trace
    // headers go out (they would need CORS allowances); its calls still show up as spans.
    tracePropagationTargets: [],
    integrations: Platform.OS === 'web' ? [browserTracingIntegration()] : [],
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubTransaction,
  });
  return Sentry;
}

/**
 * Starts error reporting (Sentry, EU region: the DSN's host decides). Without the DSN variable
 * it does nothing, so local development and CI never send anything.
 */
export function initMonitoring(): void {
  const dsn = sentryDsn();
  if (!dsn || sdk) return;
  sdk = new Promise<SentrySdk>((resolve, reject) => {
    whenIdle(() => startSdk(dsn).then(resolve, reject));
  });
  // A failed load (offline, blocked by an extension) must not break the app: say so in the console.
  sdk.catch((error: unknown) => console.warn('Sentry could not load', error));
}

/** Runs `use` once the SDK is ready; nothing happens when monitoring is off or failed to load. */
function withSdk(use: (Sentry: SentrySdk) => void): void {
  sdk?.then(use, () => undefined);
}

/** Tags reports with the account id only (never email or name); `null` on sign-out. */
export function setMonitoringUser(userId: string | null): void {
  withSdk((Sentry) => Sentry.setUser(userId ? { id: userId } : null));
}

/** Reports an error that the UI caught and handled but that should still reach us. */
export function reportError(error: unknown, tags?: Record<string, string>): void {
  withSdk((Sentry) => Sentry.captureException(error, tags ? { tags } : undefined));
}
