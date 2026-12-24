import { createClient } from './client';
import type { AnalyticsClient, AnalyticsEvent } from './events';

/** Metro only inlines the literal `process.env.EXPO_PUBLIC_*`, so each one is read by name. */
export function posthogConfig(): { key: string; host: string } | null {
  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim();
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim();
  return key && host ? { key, host } : null;
}

let client: AnalyticsClient | null = null;

/** Starts usage analytics. Without the key variables (local, CI) it does nothing and sends nothing. */
export function initAnalytics(): void {
  const config = posthogConfig();
  if (!config || client) return;
  client = createClient(config.key, config.host, process.env.EXPO_PUBLIC_ENV || 'local');
}

/** Tells PostHog who is signed in by account id only (never email, name or phone); `null` on sign-out. */
export function setAnalyticsUser(userId: string | null): void {
  if (!client) return;
  if (userId) client.identify(userId);
  else client.reset();
}

export function track(event: AnalyticsEvent): void {
  if (!client) return;
  client.capture(event.name, 'properties' in event ? event.properties : undefined);
}
