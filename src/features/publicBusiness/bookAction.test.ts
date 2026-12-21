import { bookActionFor, pendingBookingOutcome } from './bookAction';
import type { PublicSession } from './weekView';

describe('bookActionFor', () => {
  it('asks for login when signed out', () => {
    expect(bookActionFor({ status: 'signedOut' })).toBe('login');
  });
  it('sends people without a profile to onboarding first', () => {
    expect(
      bookActionFor({ status: 'needsOnboarding', hasProfile: false, pledgeRequired: false }),
    ).toBe('onboarding');
  });
  it('sends a paused account to reactivate before booking', () => {
    expect(bookActionFor({ status: 'deactivated' })).toBe('reactivate');
  });
  it('books right away when the account is ready, whatever the role', () => {
    expect(bookActionFor({ status: 'ready', role: 'alumno' })).toBe('book');
    expect(bookActionFor({ status: 'ready', role: 'profe' })).toBe('book');
  });
  it('waits while the session is still being restored', () => {
    expect(bookActionFor({ status: 'loading' })).toBe('wait');
  });
});

const NOW = new Date('2026-12-14T12:00:00Z');

function session(overrides: Partial<PublicSession> = {}): PublicSession {
  return {
    id: 's1',
    title: 'Yoga',
    startsAt: '2026-12-14T21:00:00Z',
    endsAt: '2026-12-14T22:00:00Z',
    capacity: 10,
    spotsLeft: 4,
    cancelled: false,
    instructorName: 'Lu',
    instructorAvatarPath: null,
    myBooking: null,
    ...overrides,
  };
}

describe('pendingBookingOutcome', () => {
  it('books the class they had tapped when it is still open', () => {
    const open = session();
    expect(pendingBookingOutcome([session({ id: 's0' }), open], 's1', NOW)).toEqual({
      kind: 'book',
      session: open,
    });
  });

  it('does not book twice when they already had a spot', () => {
    expect(pendingBookingOutcome([session({ myBooking: 'confirmed' })], 's1', NOW)).toEqual({
      kind: 'alreadyBooked',
    });
  });

  it('reports a class that filled up, started, was cancelled or disappeared', () => {
    const unavailable = { kind: 'unavailable' };
    expect(pendingBookingOutcome([session({ spotsLeft: 0 })], 's1', NOW)).toEqual(unavailable);
    expect(
      pendingBookingOutcome([session({ startsAt: '2026-12-14T11:00:00Z' })], 's1', NOW),
    ).toEqual(unavailable);
    expect(pendingBookingOutcome([session({ cancelled: true })], 's1', NOW)).toEqual(unavailable);
    expect(pendingBookingOutcome([session()], 'otra', NOW)).toEqual(unavailable);
  });
});
