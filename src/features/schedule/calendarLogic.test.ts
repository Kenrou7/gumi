import {
  addDays,
  cellToSlotDefaults,
  eventAccessibilityLabel,
  fromWallClock,
  modeForWidth,
  nextSessionToday,
  occupancyLabel,
  occupiedFraction,
  occupiedPercent,
  rangeLabel,
  shiftDate,
  startOfWeek,
  toCalendarEvent,
  toWallClock,
  visibleRange,
  type CalendarSession,
} from './calendarLogic';

const session: CalendarSession = {
  id: 's1',
  templateId: 't1',
  title: 'Yoga',
  // 18:30 in Buenos Aires (UTC-3), Monday 14 Dec 2026.
  startsAt: '2026-12-14T21:30:00Z',
  endsAt: '2026-12-14T22:30:00Z',
  capacity: 8,
  booked: 3,
  attendees: [
    { fullName: 'Ana Pérez', status: 'confirmed', seats: 1, companionName: null },
    { fullName: 'beto', status: 'pending', seats: 1, companionName: null },
    { fullName: 'Carla Gómez Ruiz', status: 'confirmed', seats: 1, companionName: null },
  ],
  status: 'scheduled',
  rescheduled: false,
};

describe('wall clock conversion', () => {
  it('reads an instant as Buenos Aires fields whatever the device zone', () => {
    const wall = toWallClock(new Date('2026-12-14T21:30:00Z'));
    expect([wall.getFullYear(), wall.getMonth(), wall.getDate()]).toEqual([2026, 11, 14]);
    expect([wall.getHours(), wall.getMinutes()]).toEqual([18, 30]);
  });

  it('crosses midnight with the Buenos Aires date, not the UTC one', () => {
    const wall = toWallClock(new Date('2026-12-15T01:30:00Z')); // 22:30 on the 14th
    expect([wall.getDate(), wall.getHours()]).toEqual([14, 22]);
  });

  it('round-trips back to the same instant', () => {
    const instant = new Date('2026-12-14T21:30:00Z');
    expect(fromWallClock(toWallClock(instant)).toISOString()).toBe(instant.toISOString());
  });
});

describe('weeks', () => {
  it('starts on Monday, including when the day is a Sunday', () => {
    expect(startOfWeek(new Date(2026, 11, 16)).getDate()).toBe(14); // Wednesday
    expect(startOfWeek(new Date(2026, 11, 20)).getDate()).toBe(14); // Sunday
    expect(startOfWeek(new Date(2026, 11, 14)).getDate()).toBe(14); // Monday
  });

  it('starts on Sunday when asked, including on a Saturday or a Sunday', () => {
    expect(startOfWeek(new Date(2026, 11, 16), 0).getDate()).toBe(13); // Wednesday
    expect(startOfWeek(new Date(2026, 11, 13), 0).getDate()).toBe(13); // Sunday
    expect(startOfWeek(new Date(2026, 11, 19), 0).getDate()).toBe(13); // Saturday
    expect(visibleRange(new Date(2026, 11, 16, 10), 0).from.toISOString()).toBe(
      '2026-12-13T03:00:00.000Z',
    );
    expect(rangeLabel(new Date(2026, 11, 16), 'week', 0)).toBe('Semana del 13 al 19 de dic');
  });

  it('covers seven days as instants', () => {
    const { from, to } = visibleRange(new Date(2026, 11, 16, 10));
    expect(from.toISOString()).toBe('2026-12-14T03:00:00.000Z');
    expect(to.toISOString()).toBe('2026-12-21T03:00:00.000Z');
  });

  it('moves a day on phones and a week on wide screens', () => {
    const day = new Date(2026, 11, 14);
    expect(shiftDate(day, 'day', 1).getDate()).toBe(15);
    expect(shiftDate(day, 'week', -1).getDate()).toBe(7);
    expect(addDays(day, 20).getMonth()).toBe(0);
  });

  it('picks the mode from the window width', () => {
    expect(modeForWidth(390)).toBe('day');
    expect(modeForWidth(1280)).toBe('week');
  });

  it('labels the range in Spanish', () => {
    expect(rangeLabel(new Date(2026, 11, 16), 'week')).toBe('Semana del 14 al 20 de dic');
    expect(rangeLabel(new Date(2026, 11, 30), 'week')).toBe('Semana del 28 de dic al 3 de ene');
    expect(rangeLabel(new Date(2026, 11, 14), 'day')).toBe('Lunes 14 de diciembre');
  });
});

describe('events', () => {
  it('turns a session into a wall-clock event keeping the session', () => {
    const event = toCalendarEvent(session);
    expect(event.start.getHours()).toBe(18);
    expect(event.end.getHours()).toBe(19);
    expect(event.session).toBe(session);
  });

  it('shows occupancy as text, and "Cancelada" for cancelled classes', () => {
    expect(occupancyLabel(session)).toBe('3/8');
    expect(occupancyLabel({ ...session, status: 'cancelled' })).toBe('Cancelada');
  });

  it.each([
    [0, 8, 0],
    [1, 8, 0.125],
    [3, 9, 1 / 3],
    [8, 8, 1],
    [9, 8, 1],
    [-1, 8, 0],
    [0, 0, 1],
    [2, 0, 1],
  ] as const)('%i of %i booked fills %d of the bar', (booked, capacity, fraction) => {
    expect(occupiedFraction({ booked, capacity })).toBeCloseTo(fraction, 10);
  });

  it.each([
    [1, 8, 13],
    [3, 9, 33],
    [6, 9, 67],
    [0, 8, 0],
    [8, 8, 100],
    [12, 8, 100],
    [0, 0, 100],
  ] as const)('%i of %i booked is %i%% of the bar', (booked, capacity, percent) => {
    expect(occupiedPercent({ booked, capacity })).toBe(percent);
  });

  it('describes a class for screen readers', () => {
    const label = eventAccessibilityLabel(toCalendarEvent(session));
    expect(label).toContain('Yoga');
    expect(label).toContain('18:30');
    expect(label).toContain('3 reservados de 8 lugares');
    expect(eventAccessibilityLabel(toCalendarEvent({ ...session, status: 'cancelled' }))).toContain(
      'cancelada',
    );
  });
});

describe('attendees on the agenda', () => {
  it('puts the names in the accessible label, after what the block shows', () => {
    const label = eventAccessibilityLabel(toCalendarEvent(session));
    expect(label.startsWith('Yoga 18:30 · 3/8.')).toBe(true);
    expect(label).toContain('Van: Ana Pérez, beto, Carla Gómez Ruiz');
  });

  it('finds the next class that has not ended, skipping cancelled ones', () => {
    const at = (id: string, endsAt: string, status: 'scheduled' | 'cancelled' = 'scheduled') => ({
      ...session,
      id,
      endsAt,
      status,
    });
    const sessions = [
      at('over', '2026-12-14T10:00:00Z'),
      at('cancelled', '2026-12-14T22:00:00Z', 'cancelled'),
      at('now', '2026-12-14T23:00:00Z'),
      at('later', '2026-12-15T23:00:00Z'),
    ];
    const now = new Date('2026-12-14T20:00:00Z');
    expect(nextSessionToday(sessions, now)?.id).toBe('now');
    expect(nextSessionToday(sessions.slice(0, 2), now)).toBeUndefined();
  });
});

describe('empty cell', () => {
  it('prefills weekday (0 = Sunday) and zero-padded time', () => {
    expect(cellToSlotDefaults(new Date(2026, 11, 14, 9, 0))).toEqual({
      weekday: 1,
      startTime: '09:00',
    });
    expect(cellToSlotDefaults(new Date(2026, 11, 20, 18, 30))).toEqual({
      weekday: 0,
      startTime: '18:30',
    });
  });
});
