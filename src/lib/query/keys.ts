/**
 * Every query key lives here, so an action can invalidate exactly what it changes.
 * Keys start with the account id: a different account never reads another one's cache.
 */
export const queryKeys = {
  myBusiness: (userId: string) => ['account', userId, 'my-business'] as const,
  /** Requests, payments and balances shown in Solicitudes. */
  requests: (userId: string) => ['account', userId, 'requests'] as const,
  students: (userId: string) => ['account', userId, 'students'] as const,
  pendingCount: (userId: string) => ['account', userId, 'pending-count'] as const,
  /** The classes the account takes as a student, across shops. */
  taken: (userId: string) => ['account', userId, 'taken'] as const,
  scheduleBase: (userId: string) => ['account', userId, 'schedule-base'] as const,
  /** The teacher's classes of one week (`weekStartMs` is the visible week's first instant). */
  weekSessions: (userId: string, businessId: string, weekStartMs: number) =>
    ['account', userId, 'week-sessions', businessId, weekStartMs] as const,
  weekSessionsAll: (userId: string) => ['account', userId, 'week-sessions'] as const,
  /** Next-class card of the teacher's agenda. */
  nextClass: (userId: string) => ['account', userId, 'next-class'] as const,
  /** A shop's public page, as seen by this account (or by nobody, with `userId` null). */
  publicPage: (userId: string | null, slug: string) =>
    ['account', userId ?? 'anonymous', 'public-page', slug] as const,
  publicPagesAll: (userId: string) => ['account', userId, 'public-page'] as const,
} as const;

/** What a booking change (book, cancel, approve, reject, credits) makes stale, for both sides. */
export function bookingKeys(userId: string): readonly (readonly unknown[])[] {
  return [
    queryKeys.requests(userId),
    queryKeys.students(userId),
    queryKeys.pendingCount(userId),
    queryKeys.taken(userId),
    queryKeys.weekSessionsAll(userId),
    queryKeys.nextClass(userId),
    queryKeys.publicPagesAll(userId),
  ];
}
