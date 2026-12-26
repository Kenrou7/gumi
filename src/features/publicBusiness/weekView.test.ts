import { groupByDay } from '@/features/classView/dayGroups';

import {
  canBook,
  rowBadge,
  sessionStatus,
  spotsLabel,
  timeRange,
  toCalendarSession,
  withoutMyBookings,
  type PublicSession,
} from './weekView';

const NOW = new Date('2026-12-14T12:00:00Z');

function session(overrides: Partial<PublicSession> = {}): PublicSession {
  return {
    id: 's1',
    title: 'Yoga',
    startsAt: '2026-12-14T21:00:00Z', // 18:00 in Buenos Aires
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

describe('sessionStatus', () => {
  it('is open when there is room and it has not started', () => {
    expect(sessionStatus(session(), NOW)).toBe('open');
  });
  it('is full without spots', () => {
    expect(sessionStatus(session({ spotsLeft: 0 }), NOW)).toBe('full');
  });
  it('is past once it started, even with spots left', () => {
    expect(sessionStatus(session({ startsAt: '2026-12-14T11:00:00Z' }), NOW)).toBe('past');
  });
  it('shows mine over full', () => {
    expect(sessionStatus(session({ spotsLeft: 0, myBooking: 'confirmed' }), NOW)).toBe('confirmed');
    expect(sessionStatus(session({ myBooking: 'pending' }), NOW)).toBe('pending');
  });
  it('shows cancelled over everything else', () => {
    expect(sessionStatus(session({ cancelled: true, myBooking: 'confirmed' }), NOW)).toBe(
      'cancelled',
    );
  });
});

describe('rowBadge: the tag is only for exceptions', () => {
  it('has none when there is plenty of room (the Reservar button says it)', () => {
    expect(rowBadge(session({ spotsLeft: 4 }), NOW)).toBeNull();
  });
  it('says how many spots are left when few', () => {
    expect(rowBadge(session({ spotsLeft: 2 }), NOW)).toEqual({
      status: 'full',
      label: 'Quedan 2 lugares',
    });
    expect(rowBadge(session({ spotsLeft: 1 }), NOW)?.label).toBe('Queda 1 lugar');
  });
  it('says full, booked and cancelled', () => {
    expect(rowBadge(session({ spotsLeft: 0 }), NOW)).toEqual({ status: 'full' });
    expect(rowBadge(session({ myBooking: 'confirmed' }), NOW)).toEqual({ status: 'confirmed' });
    expect(rowBadge(session({ cancelled: true }), NOW)).toEqual({ status: 'cancelled' });
  });
});

describe('canBook', () => {
  it('only allows open classes', () => {
    expect(canBook('open')).toBe(true);
    for (const status of ['full', 'past', 'confirmed', 'cancelled'] as const) {
      expect(canBook(status)).toBe(false);
    }
  });
});

describe('spotsLabel', () => {
  it('pluralises', () => {
    expect(spotsLabel(session({ spotsLeft: 0 }))).toBe('Sin lugares');
    expect(spotsLabel(session({ spotsLeft: 1 }))).toBe('Queda 1 lugar');
    expect(spotsLabel(session({ spotsLeft: 4 }))).toBe('Quedan 4 lugares');
  });
});

describe('groupByDay', () => {
  it('groups by Buenos Aires day and sorts by time', () => {
    const late = session({
      id: 'late',
      startsAt: '2026-12-15T00:30:00Z',
      endsAt: '2026-12-15T01:30:00Z',
    });
    const early = session({
      id: 'early',
      startsAt: '2026-12-14T13:00:00Z',
      endsAt: '2026-12-14T14:00:00Z',
    });
    const nextDay = session({
      id: 'next',
      startsAt: '2026-12-15T21:00:00Z',
      endsAt: '2026-12-15T22:00:00Z',
    });
    const groups = groupByDay([nextDay, late, early]);
    // 00:30Z on the 15th is still the 14th, 21:30 in Buenos Aires.
    expect(groups.map((g) => g.sessions.map((s) => s.id))).toEqual([['early', 'late'], ['next']]);
    expect(groups[0]?.heading).toBe('Lunes 14 de diciembre');
  });
  it('returns nothing for no sessions', () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe('toCalendarSession', () => {
  it('derives booked from the free spots and carries no attendee identity', () => {
    const result = toCalendarSession(session({ capacity: 8, spotsLeft: 3 }));
    expect(result.booked).toBe(5);
    expect(result.attendees).toEqual([]);
    expect(result.status).toBe('scheduled');
  });
  it('marks cancelled classes and never goes below zero', () => {
    const result = toCalendarSession(session({ capacity: 4, spotsLeft: 9, cancelled: true }));
    expect(result.booked).toBe(0);
    expect(result.status).toBe('cancelled');
  });
  it('draws my own booking as taken, so it never looks like a free slot', () => {
    const shop = { name: 'Estudio', slug: 'estudio' };
    const mine = toCalendarSession(session({ myBooking: 'confirmed' }), shop);
    expect(mine.taken).toEqual({
      status: 'confirmed',
      businessName: 'Estudio',
      businessSlug: 'estudio',
    });
    expect(toCalendarSession(session(), shop).taken).toBeUndefined();
  });
});

describe('withoutMyBookings', () => {
  it('drops the sessions I booked and keeps the rest', () => {
    const list = [session({ id: 'a', myBooking: 'pending' }), session({ id: 'b' })];
    expect(withoutMyBookings(list).map((s) => s.id)).toEqual(['b']);
  });
});

describe('timeRange', () => {
  it('formats in Buenos Aires time whatever the device zone', () => {
    expect(timeRange(session())).toBe('18:00 – 19:00');
  });
});
