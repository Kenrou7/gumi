// eslint-disable-next-line import/no-named-as-default -- the SDK's documented usage is `import posthog`
import posthog from 'posthog-js';

import { scrubUrls, type AnalyticsClient } from './events';

/**
 * PostHog in the browser, EU region (the host decides). Cookie-free (localStorage), no session
 * recording, no autocapture (it would send what people see and type), no surveys, no remote
 * scripts, and the server discards the IP. Page views follow the router's history changes.
 */
export function createClient(key: string, host: string, environment: string): AnalyticsClient {
  posthog.init(key, {
    api_host: host,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: 'history_change',
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    rageclick: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    ip: false,
    before_send: scrubUrls,
  });
  // dev and production share one PostHog project: this property lets us filter dev out.
  posthog.register({ environment });
  return {
    capture: (name, properties) => posthog.capture(name, properties),
    identify: (userId) => posthog.identify(userId),
    reset: () => posthog.reset(),
  };
}
