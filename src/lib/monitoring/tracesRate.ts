/** Share of page loads that send a performance trace in production. */
export const PRODUCTION_TRACES_SAMPLE_RATE = 0.05;

/**
 * Traces cost Sentry quota, so only production samples them; dev and local send none
 * (`EXPO_PUBLIC_ENV` is `development` / `production`, empty locally).
 */
export function tracesSampleRateFor(environment: string | undefined): number {
  return environment === 'production' ? PRODUCTION_TRACES_SAMPLE_RATE : 0;
}
