import {
  SESSION_CHECK_INTERVAL_MS,
  SESSION_RESUME_MIN_GAP_MS,
  isSessionGone,
  shouldCheckSession,
} from './sessionCheck';

describe('shouldCheckSession', () => {
  it('always checks on start and when never checked', () => {
    expect(shouldCheckSession('start', 1000, 999)).toBe(true);
    expect(shouldCheckSession('resume', 1000, null)).toBe(true);
    expect(shouldCheckSession('interval', 1000, null)).toBe(true);
  });

  it('throttles quick returns to the app', () => {
    expect(shouldCheckSession('resume', 5000, 0)).toBe(false);
    expect(shouldCheckSession('resume', SESSION_RESUME_MIN_GAP_MS, 0)).toBe(true);
  });

  it('checks on the interval only once it has elapsed', () => {
    expect(shouldCheckSession('interval', SESSION_CHECK_INTERVAL_MS - 1, 0)).toBe(false);
    expect(shouldCheckSession('interval', SESSION_CHECK_INTERVAL_MS, 0)).toBe(true);
  });
});

describe('isSessionGone', () => {
  it('is false without an error', () => {
    expect(isSessionGone(null)).toBe(false);
    expect(isSessionGone(undefined)).toBe(false);
  });

  it('is true when the server says the session or user does not exist', () => {
    expect(isSessionGone({ code: 'session_not_found', status: 403 })).toBe(true);
    expect(isSessionGone({ code: 'bad_jwt', status: 401 })).toBe(true);
    expect(isSessionGone({ name: 'AuthSessionMissingError' })).toBe(true);
    expect(isSessionGone({ status: 401 })).toBe(true);
  });

  it('is false for network and server failures', () => {
    expect(isSessionGone({ name: 'AuthRetryableFetchError', status: 0 })).toBe(false);
    expect(isSessionGone({ status: 500 })).toBe(false);
    expect(isSessionGone({ status: 429, code: 'over_request_rate_limit' })).toBe(false);
    expect(isSessionGone({ name: 'AuthUnknownError' })).toBe(false);
  });
});
