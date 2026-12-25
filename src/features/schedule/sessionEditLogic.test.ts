import type { CalendarSession } from './calendarLogic';
import type { Slot } from './scheduleLogic';
import {
  draftStart,
  rescheduleErrorMessage,
  sessionToDraft,
  staleScheduleTime,
  validateSessionDraft,
  type SessionDraft,
} from './sessionEditLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

// Monday 14 Dec 2026, 18:30 in Buenos Aires (UTC-3), one hour long.
const session: CalendarSession = {
  id: 's1',
  templateId: 't1',
  title: 'Yoga',
  startsAt: '2026-12-14T21:30:00Z',
  endsAt: '2026-12-14T22:30:00Z',
  capacity: 8,
  booked: 3,
  attendees: [],
  status: 'scheduled',
  rescheduled: false,
};
const NOW = Date.parse('2026-12-10T12:00:00Z');
const draft: SessionDraft = {
  date: '15/12/2026',
  startTime: '18:00',
  durationMinutes: '60',
  capacity: '8',
};

describe('sessionToDraft / draftStart', () => {
  it('shows the class in Buenos Aires time and round-trips to the same instant', () => {
    const current = sessionToDraft(session);
    expect(current).toEqual({
      date: '14/12/2026',
      startTime: '18:30',
      durationMinutes: '60',
      capacity: '8',
    });
    expect(draftStart(current)?.toISOString()).toBe('2026-12-14T21:30:00.000Z');
  });

  it('rejects impossible dates instead of rolling them over', () => {
    expect(draftStart({ ...draft, date: '31/02/2026' })).toBeNull();
    expect(draftStart({ ...draft, date: 'mañana' })).toBeNull();
    expect(draftStart({ ...draft, startTime: '25:00' })).toBeNull();
  });
});

describe('validateSessionDraft', () => {
  it('accepts a valid future change', () => {
    expect(validateSessionDraft(draft, 3, NOW, CLASE)).toEqual({});
  });

  it('accepts a capacity equal to the bookings but not below', () => {
    expect(validateSessionDraft({ ...draft, capacity: '3' }, 3, NOW, CLASE)).toEqual({});
    expect(validateSessionDraft({ ...draft, capacity: '2' }, 3, NOW, CLASE).capacity).toMatch(
      /3 reservas/,
    );
  });

  it('rejects the past, bad dates and out-of-range numbers', () => {
    expect(validateSessionDraft({ ...draft, date: '01/12/2026' }, 0, NOW, CLASE).date).toMatch(
      /futuro/,
    );
    expect(validateSessionDraft({ ...draft, date: '31/02/2026' }, 0, NOW, CLASE).date).toMatch(
      /fecha real/,
    );
    expect(
      validateSessionDraft({ ...draft, startTime: '9' }, 0, NOW, CLASE).startTime,
    ).toBeDefined();
    expect(
      validateSessionDraft({ ...draft, durationMinutes: '0' }, 0, NOW, CLASE).durationMinutes,
    ).toBeDefined();
    expect(
      validateSessionDraft({ ...draft, capacity: '501' }, 0, NOW, CLASE).capacity,
    ).toBeDefined();
  });
});

describe('staleScheduleTime', () => {
  const slot: Slot = {
    id: 't1',
    title: 'Yoga',
    weekday: 1,
    startTime: '19:00',
    durationMinutes: 60,
    capacity: null,
    activityId: 'act1',
  };

  it('returns the schedule hour when the class kept an old one', () => {
    expect(staleScheduleTime(session, slot)).toBe('19:00');
  });

  it('is null when the hour matches, the class was moved by hand, or it has no schedule', () => {
    expect(staleScheduleTime(session, { ...slot, startTime: '18:30' })).toBeNull();
    expect(staleScheduleTime({ ...session, rescheduled: true }, slot)).toBeNull();
    expect(staleScheduleTime(session, undefined)).toBeNull();
    expect(staleScheduleTime({ ...session, status: 'cancelled' }, slot)).toBeNull();
  });
});

describe('rescheduleErrorMessage', () => {
  it('translates known server errors and ignores unknown ones', () => {
    expect(rescheduleErrorMessage(new Error('capacity_below_booked'), CLASE)).toMatch(/reservas/);
    expect(rescheduleErrorMessage(new Error('boom'), CLASE)).toBeNull();
    expect(rescheduleErrorMessage('x', CLASE)).toBeNull();
  });
});
