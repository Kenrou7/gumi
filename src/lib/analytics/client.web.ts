import { prepareEvent, type AnalyticsClient } from './events';

type Posthog = typeof import('posthog-js').default;

/** Waits for the browser to be idle so the SDK never competes with the first paint. */
function whenIdle(run: () => void): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 0);
}

async function startPosthog(key: string, host: string, environment: string): Promise<Posthog> {
  // eslint-disable-next-line import/no-named-as-default -- the SDK's documented usage is `import posthog`
  const { default: posthog } = await import('posthog-js');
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
    before_send: prepareEvent(environment),
  });
  return posthog;
}

/**
 * PostHog in the browser, EU region (the host decides). Cookie-free (localStorage), no session
 * recording, no autocapture (it would send what people see and type), no surveys, no remote
 * scripts, and the server discards the IP. Page views follow the router's history changes.
 *
 * The SDK is its own chunk and loads when the browser is idle; events fired meanwhile wait on the
 * same promise and go out in order.
 */
export function createClient(key: string, host: string, environment: string): AnalyticsClient {
  const ready = new Promise<Posthog>((resolve, reject) => {
    whenIdle(() => startPosthog(key, host, environment).then(resolve, reject));
  });
  // A failed load (offline, blocked by an extension) must not break the app: say so in the console.
  ready.catch((error: unknown) => console.warn('PostHog could not load', error));
  const withClient = (use: (posthog: Posthog) => void) => void ready.then(use, () => undefined);
  return {
    capture: (name, properties) => withClient((posthog) => posthog.capture(name, properties)),
    identify: (userId) => withClient((posthog) => posthog.identify(userId)),
    reset: () => withClient((posthog) => posthog.reset()),
  };
}
