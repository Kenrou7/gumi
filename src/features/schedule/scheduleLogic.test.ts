import {
  agendaCountIsStale,
  EMPTY_SLOT,
  endTime,
  formatSessionStart,
  groupByWeekday,
  normalizeTime,
  slotToDraft,
  validateDefaultCapacity,
  validateSlot,
  type Slot,
} from './scheduleLogic';

const valid = { ...EMPTY_SLOT, startTime: '18:30' };

describe('normalizeTime', () => {
  it('pads the hour and rejects malformed values', () => {
    expect(normalizeTime('9:05')).toBe('09:05');
    expect(normalizeTime(' 18:30 ')).toBe('18:30');
    expect(normalizeTime('24:00')).toBeNull();
    expect(normalizeTime('9:5')).toBeNull();
    expect(normalizeTime('')).toBeNull();
  });
});

describe('validateSlot', () => {
  it('accepts a complete slot, with or without its own capacity', () => {
    expect(validateSlot(valid)).toEqual({});
    expect(validateSlot({ ...valid, capacity: '12' })).toEqual({});
  });

  it('flags each invalid field', () => {
    const errors = validateSlot({
      title: '  ',
      weekday: 1,
      startTime: '25:00',
      durationMinutes: '0',
      capacity: '501',
    });
    expect(Object.keys(errors).sort()).toEqual([
      'capacity',
      'durationMinutes',
      'startTime',
      'title',
    ]);
  });

  it('rejects non-numeric duration and capacity', () => {
    expect(validateSlot({ ...valid, durationMinutes: '6o' }).durationMinutes).toBeDefined();
    expect(validateSlot({ ...valid, capacity: '-3' }).capacity).toBeDefined();
  });
});

describe('validateDefaultCapacity', () => {
  it('requires 1..500', () => {
    expect(validateDefaultCapacity('10')).toBeUndefined();
    expect(validateDefaultCapacity('0')).toBeDefined();
    expect(validateDefaultCapacity('')).toBeDefined();
  });
});

describe('endTime', () => {
  it('adds the duration and wraps past midnight', () => {
    expect(endTime('18:00', 90)).toBe('19:30');
    expect(endTime('23:30', 60)).toBe('00:30');
  });
});

describe('groupByWeekday', () => {
  const slot = (id: string, weekday: number, startTime: string): Slot => ({
    id,
    title: 'Clase',
    weekday,
    startTime,
    durationMinutes: 60,
    capacity: null,
    activityId: 'act1',
  });

  it('orders Monday first, Sunday last, sorted by time and skipping empty days', () => {
    const groups = groupByWeekday([
      slot('dom', 0, '10:00'),
      slot('mie-tarde', 3, '19:00'),
      slot('mie-mañana', 3, '08:00'),
      slot('lun', 1, '18:00'),
    ]);
    expect(groups.map((g) => g.weekday.label)).toEqual(['Lunes', 'Miércoles', 'Domingo']);
    expect(groups[1]?.slots.map((s) => s.id)).toEqual(['mie-mañana', 'mie-tarde']);
  });
});

describe('slotToDraft', () => {
  it('turns numbers into form strings and null capacity into empty', () => {
    expect(
      slotToDraft({
        id: 'a',
        title: 'Yoga',
        weekday: 2,
        startTime: '07:00',
        durationMinutes: 45,
        capacity: null,
        activityId: 'act1',
      }),
    ).toEqual({
      title: 'Yoga',
      weekday: 2,
      startTime: '07:00',
      durationMinutes: '45',
      capacity: '',
    });
  });
});

describe('formatSessionStart', () => {
  it('shows Buenos Aires local time regardless of the device zone', () => {
    // 21:00 UTC = 18:00 in Buenos Aires (UTC-3, no DST).
    expect(formatSessionStart('2026-12-14T21:00:00Z')).toMatch(/18:00$/);
  });
});

describe('agendaCountIsStale', () => {
  it('flags an agenda that says 2 when the roster lists 3', () => {
    expect(agendaCountIsStale(2, 3)).toBe(true);
    expect(agendaCountIsStale(3, 2)).toBe(true);
  });

  it('is fine when count and list match', () => {
    expect(agendaCountIsStale(2, 2)).toBe(false);
    expect(agendaCountIsStale(0, 0)).toBe(false);
  });
});
