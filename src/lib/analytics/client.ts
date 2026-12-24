import type { AnalyticsClient } from './events';

/** Phones: the PostHog React Native SDK comes later, so there is nothing to start yet. */
export function createClient(
  _key: string,
  _host: string,
  _environment: string,
): AnalyticsClient | null {
  return null;
}
