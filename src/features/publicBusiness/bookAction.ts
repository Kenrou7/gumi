import type { AccessState } from '@/features/auth/accessState';

import { canBook, sessionStatus, type PublicSession } from './weekView';

export type PendingOutcome =
  { kind: 'book'; session: PublicSession } | { kind: 'alreadyBooked' } | { kind: 'unavailable' };

/** What to do with the class someone came back to book after signing in. */
export function pendingBookingOutcome(
  sessions: PublicSession[],
  sessionId: string,
  now: Date,
): PendingOutcome {
  const session = sessions.find((candidate) => candidate.id === sessionId);
  if (!session) return { kind: 'unavailable' };
  if (session.myBooking && !session.cancelled) return { kind: 'alreadyBooked' };
  return canBook(sessionStatus(session, now)) ? { kind: 'book', session } : { kind: 'unavailable' };
}

/** What tapping "Reservar" has to do first, given who is looking at the page. */
export type BookAction = 'wait' | 'login' | 'onboarding' | 'reactivate' | 'book';

export function bookActionFor(access: AccessState): BookAction {
  switch (access.status) {
    case 'loading':
      return 'wait';
    case 'signedOut':
      return 'login';
    case 'needsOnboarding':
      return 'onboarding';
    case 'deactivated':
      return 'reactivate';
    case 'ready':
      // No "join" step: booking makes them a student of the business (book_session).
      return 'book';
  }
}
