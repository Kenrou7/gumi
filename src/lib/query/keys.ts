/**
 * Every query key lives here, so an action can invalidate exactly what it changes.
 * Keys start with the account id: a different account never reads another one's cache.
 */
export const queryKeys = {
  /** A global on/off switch of the database (same answer for every account). */
  feature: (name: string) => ['feature', name] as const,
  myBusiness: (userId: string) => ['account', userId, 'my-business'] as const,
  /** Requests, payments and balances shown in Solicitudes. */
  requests: (userId: string) => ['account', userId, 'requests'] as const,
  students: (userId: string) => ['account', userId, 'students'] as const,
  /** What the shop still needs to open reservations (agenda checklist, hints, bar bubble). */
  readiness: (userId: string) => ['account', userId, 'readiness'] as const,
  pendingCount: (userId: string) => ['account', userId, 'pending-count'] as const,
  /** Plan, limits and notices of a business (staff only). */
  planStatus: (userId: string, businessId: string) =>
    ['account', userId, 'plan-status', businessId] as const,
  /** The bell's list of notices and its unread count (both under one prefix). */
  notifications: (userId: string) => ['account', userId, 'notifications'] as const,
  unreadCount: (userId: string) => ['account', userId, 'notifications', 'unread'] as const,
  /** The classes the account takes as a student, across shops. */
  taken: (userId: string) => ['account', userId, 'taken'] as const,
  scheduleBase: (userId: string) => ['account', userId, 'schedule-base'] as const,
  /** The teacher's classes of one week (`weekStartMs` is the visible week's first instant). */
  weekSessions: (userId: string, businessId: string, weekStartMs: number) =>
    ['account', userId, 'week-sessions', businessId, weekStartMs] as const,
  /** Closed days (holidays, vacations) that have not ended yet. */
  closedPeriods: (userId: string, businessId: string) =>
    ['account', userId, 'closed-periods', businessId] as const,
  weekSessionsAll: (userId: string) => ['account', userId, 'week-sessions'] as const,
  /** Next-class card of the teacher's agenda. */
  nextClass: (userId: string) => ['account', userId, 'next-class'] as const,
  profileBadge: (userId: string) => ['account', userId, 'profile-badge'] as const,
  /** The shops this account attends as a student, with credits (Explorar → Mis comercios). */
  myBusinesses: (userId: string) => ['account', userId, 'my-businesses'] as const,
  creditHistory: (userId: string, slug: string) =>
    ['account', userId, 'my-businesses', 'credit-history', slug] as const,
  /** Who is signed up to one class (the teacher's class detail). */
  roster: (userId: string, sessionId: string) => ['account', userId, 'roster', sessionId] as const,
  rosterAll: (userId: string) => ['account', userId, 'roster'] as const,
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
    queryKeys.myBusinesses(userId),
    queryKeys.rosterAll(userId),
  ];
}
