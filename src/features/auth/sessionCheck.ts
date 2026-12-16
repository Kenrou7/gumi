/**
 * When to re-validate the session against the server, and which answers mean it is gone.
 * `signOut({ scope: 'global' })` revokes refresh tokens, but another device keeps a valid access
 * token until it expires: only `getUser()` (a server call) notices the revoked session.
 */

export type CheckReason = 'start' | 'resume' | 'interval';

/** How often to re-check while the app stays open and visible. */
export const SESSION_CHECK_INTERVAL_MS = 3 * 60 * 1000;
/** Coming back to the app checks right away, but not more often than this (focus can flap). */
export const SESSION_RESUME_MIN_GAP_MS = 10 * 1000;

export function shouldCheckSession(
  reason: CheckReason,
  now: number,
  lastCheckedAt: number | null,
): boolean {
  if (lastCheckedAt === null || reason === 'start') return true;
  const elapsed = now - lastCheckedAt;
  return elapsed >= (reason === 'resume' ? SESSION_RESUME_MIN_GAP_MS : SESSION_CHECK_INTERVAL_MS);
}

type AuthFailure = { name?: string; status?: number; code?: string } | null | undefined;

const GONE_CODES = new Set(['session_not_found', 'user_not_found', 'bad_jwt', 'no_authorization']);

/**
 * True only when the server answered that the session no longer exists or is invalid.
 * Network errors, timeouts and 5xx keep the session: being offline must never sign anyone out.
 */
export function isSessionGone(error: AuthFailure): boolean {
  if (!error) return false;
  if (error.name === 'AuthRetryableFetchError') return false;
  if (error.name === 'AuthSessionMissingError') return true;
  if (error.code && GONE_CODES.has(error.code)) return true;
  return error.status === 401 || error.status === 403;
}
