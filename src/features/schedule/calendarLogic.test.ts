import {
  addDays,
  cellToSlotDefaults,
  attendeesPreview,
  eventAccessibilityLabel,
  fromWallClock,
  initialsOf,
  modeForWidth,
  nextSessionToday,
  occupancyLabel,
  occupancyLevel,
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
    { fullName: 'Ana Pérez', status: 'confirmed' },
    { fullName: 'beto', status: 'pending' },
    { fullName: 'Carla Gómez Ruiz', status: 'confirmed' },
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
    [0, 8, 'available'],
    [3, 8, 'available'],
    [4, 8, 'available'],
    [5, 8, 'fillingUp'],
    [7, 8, 'fillingUp'],
    [8, 8, 'full'],
    [9, 8, 'full'],
    [0, 0, 'full'],
    [1, 1, 'full'],
  ] as const)('%i of %i booked is %s', (booked, capacity, level) => {
    expect(occupancyLevel({ booked, capacity })).toBe(level);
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
  it('takes up to two initials, uppercased', () => {
    expect(initialsOf('Ana Pérez')).toBe('AP');
    expect(initialsOf('  beto ')).toBe('B');
    expect(initialsOf('Carla Gómez Ruiz')).toBe('CG');
    expect(initialsOf('')).toBe('');
  });

  it('shows the first three and how many more', () => {
    const people = ['Ana Pérez', 'Beto Gil', 'Carla Ruiz', 'Dani Sol', 'Eva Paz'].map(
      (fullName) => ({ fullName, status: 'confirmed' as const }),
    );
    expect(attendeesPreview(people)).toBe('AP · BG · CR · +2');
    expect(attendeesPreview(people.slice(0, 3))).toBe('AP · BG · CR');
    expect(attendeesPreview([])).toBe('');
  });

  it('puts the initials and the names in the accessible label', () => {
    const label = eventAccessibilityLabel(toCalendarEvent(session));
    expect(label.startsWith('Yoga 18:30 · 3/8 AP · B · CG.')).toBe(true);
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
