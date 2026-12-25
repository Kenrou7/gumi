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

type Bag = Record<string, unknown>;

/**
 * `before_send` that stamps every event with `environment` and cleans its URLs. dev and production
 * share one PostHog project, so the stamp must not depend on what the SDK persisted:
 * `posthog.reset()` (sign-out) wipes registered super properties.
 */
export function prepareEvent(environment: string): <T extends Scrubbable>(event: T) => T {
  return (event) => {
    if (!event) return event;
    event.properties = { ...event.properties, environment };
    return scrubUrls(event);
  };
}
type Scrubbable = { properties?: Bag; $set?: Bag; $set_once?: Bag } | null;

function scrubBag(bag: Bag | undefined): void {
  if (!bag) return;
  for (const key of URL_KEYS) {
    if (key in bag) bag[key] = stripUrl(bag[key]);
  }
}

/**
 * `before_send` for PostHog: cleans every URL property of an event. posthog-js also puts the
 * `$initial_*` URLs in the top-level `$set` / `$set_once` (person profile), so those are cleaned too.
 */
export function scrubUrls<T extends Scrubbable>(event: T): T {
  if (!event) return event;
  scrubBag(event.properties);
  scrubBag(event.$set);
  scrubBag(event.$set_once);
  return event;
}
