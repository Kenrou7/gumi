/** Usage events we send to PostHog. Properties are never personal data (no email, name or phone). */
export type AnalyticsEvent =
  | { name: 'signed_in' }
  | { name: 'booking_created'; properties: { status: 'pending' | 'confirmed' } }
  | { name: 'booking_cancelled' }
  | { name: 'business_created' }
  | { name: 'pack_created' };

export type AnalyticsClient = {
  capture(name: string, properties?: Record<string, unknown>): void;
  identify(userId: string): void;
  reset(): void;
};

const URL_KEYS = ['$current_url', '$referrer', '$initial_current_url', '$initial_referrer'];

/** Drops query string and hash: login callbacks and links can carry codes or tokens there. */
export function stripUrl(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return value.split(/[?#]/)[0];
}

/** `before_send` for PostHog: cleans every URL property of an event. */
export function scrubUrls<T extends { properties?: Record<string, unknown> } | null>(event: T): T {
  if (!event?.properties) return event;
  for (const key of URL_KEYS) {
    if (key in event.properties) event.properties[key] = stripUrl(event.properties[key]);
  }
  return event;
}
