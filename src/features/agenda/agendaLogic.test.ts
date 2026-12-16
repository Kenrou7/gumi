import type { MyBooking } from '@/features/myBookings/bookingsLogic';
import {
  eventAccessibilityLabel,
  occupancyLabel,
  toCalendarEvent,
  type CalendarSession,
} from '@/features/schedule/calendarLogic';

import {
  applyAgendaFilter,
  bookingToTakenSession,
  creditsSummaryText,
  inRange,
  mergeAgenda,
  reserveTarget,
  showsFilter,
} from './agendaLogic';

const BUSINESS = { slug: 'yoga-sur', name: 'Yoga Sur' };

function booking(overrides: Partial<MyBooking> = {}): MyBooking {
  return {
    bookingId: 'b1',
    sessionId: 's1',
    title: 'Pilates',
    startsAt: '2026-12-16T21:00:00Z',
    endsAt: '2026-12-16T22:00:00Z',
    status: 'confirmed',
    sessionCancelled: false,
    instructorName: 'Ana',
    instructorAvatarPath: null,
    businessName: 'Yoga Sur',
    businessAddress: '',
    cancelDeadline: null,
    seats: 1,
    companionName: null,
    maxSeats: 1,
    undoDeadline: null,
    ...overrides,
  };
}

function given(id: string, startsAt: string): CalendarSession {
  return {
    id,
    templateId: 't',
    title: 'Yoga',
    startsAt,
    endsAt: startsAt,
    capacity: 8,
    booked: 3,
    attendees: [],
    status: 'scheduled',
    rescheduled: false,
  };
}

describe('bookingToTakenSession', () => {
  it('turns a confirmed booking into a taken class without counts or people', () => {
    const session = bookingToTakenSession(booking(), BUSINESS);
    expect(session?.taken).toEqual({
      status: 'confirmed',
      businessName: 'Yoga Sur',
      businessSlug: 'yoga-sur',
    });
    expect(session?.attendees).toEqual([]);
    expect(session?.booked).toBe(0);
  });

  it('keeps pending bookings', () => {
    expect(bookingToTakenSession(booking({ status: 'pending' }), BUSINESS)?.taken?.status).toBe(
      'pending',
    );
  });

  it.each(['cancelled', 'attended', 'no_show'] as const)('drops a %s booking', (status) => {
    expect(bookingToTakenSession(booking({ status }), BUSINESS)).toBeNull();
  });

  it('drops a booking of a class the teacher called off', () => {
    expect(bookingToTakenSession(booking({ sessionCancelled: true }), BUSINESS)).toBeNull();
  });
});

describe('taken labels (never only colour)', () => {
  it('says Vas / Pendiente in the block text and in the accessible name', () => {
    const confirmed = bookingToTakenSession(booking(), BUSINESS);
    const pending = bookingToTakenSession(booking({ status: 'pending' }), BUSINESS);
    if (!confirmed || !pending) throw new Error('expected sessions');
    expect(occupancyLabel(confirmed)).toBe('Vas');
    expect(occupancyLabel(pending)).toBe('Pendiente');
    const label = eventAccessibilityLabel(toCalendarEvent(confirmed));
    expect(label).toContain('· Vas');
    expect(label).toContain('Yoga Sur');
    expect(eventAccessibilityLabel(toCalendarEvent(pending))).toContain('· Pendiente');
  });
});

describe('filter', () => {
  const take = bookingToTakenSession(booking(), BUSINESS);
  const sessions = [given('g1', '2026-12-16T12:00:00Z'), ...(take ? [take] : [])];

  it('shows the filter only when the account gives and takes', () => {
    expect(showsFilter(true, true)).toBe(true);
    expect(showsFilter(true, false)).toBe(false);
    expect(showsFilter(false, true)).toBe(false);
  });

  it('Doy keeps what I give, Tomo what I take, Todas both', () => {
    expect(applyAgendaFilter(sessions, 'give').map((s) => s.id)).toEqual(['g1']);
    expect(applyAgendaFilter(sessions, 'take').map((s) => s.id)).toEqual(['s1']);
    expect(applyAgendaFilter(sessions, 'all')).toHaveLength(2);
  });
});

describe('mergeAgenda / inRange', () => {
  it('orders given and taken classes by start', () => {
    const take = bookingToTakenSession(booking(), BUSINESS);
    if (!take) throw new Error('expected a session');
    const merged = mergeAgenda(
      [given('late', '2026-12-17T12:00:00Z'), given('early', '2026-12-15T12:00:00Z')],
      [take],
    );
    expect(merged.map((s) => s.id)).toEqual(['early', 's1', 'late']);
  });

  it('keeps classes starting in [from, to)', () => {
    const list = [given('a', '2026-12-14T00:00:00Z'), given('b', '2026-12-20T23:59:59Z')];
    const from = new Date('2026-12-14T00:00:00Z');
    const to = new Date('2026-12-21T00:00:00Z');
    expect(inRange(list, from, to)).toHaveLength(2);
    expect(inRange(list, to, new Date('2026-12-28T00:00:00Z'))).toHaveLength(0);
  });
});

describe('reserveTarget', () => {
  it('goes to Comercios with no shops, straight to the only shop, and asks with several', () => {
    expect(reserveTarget([])).toEqual({ kind: 'explore' });
    expect(reserveTarget([BUSINESS])).toEqual({ kind: 'business', slug: 'yoga-sur' });
    const two = [BUSINESS, { slug: 'b', name: 'B' }];
    expect(reserveTarget(two)).toEqual({ kind: 'choose', businesses: two });
  });
});

describe('creditsSummaryText', () => {
  it('speaks plural, singular and none', () => {
    const name = 'Estudio Gumi';
    expect(creditsSummaryText({ name, credits: 3 })).toBe('Te quedan 3 créditos en Estudio Gumi');
    expect(creditsSummaryText({ name, credits: 1 })).toBe('Te queda 1 crédito en Estudio Gumi');
    expect(creditsSummaryText({ name, credits: 0 })).toBe('No te quedan créditos en Estudio Gumi');
  });
});
