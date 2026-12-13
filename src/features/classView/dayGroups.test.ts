import { dayHeading, groupByDay } from './dayGroups';

// Monday 14 Dec 2026, 12:00 in Buenos Aires.
const NOW = new Date('2026-12-14T15:00:00Z');

describe('dayHeading', () => {
  it('says Hoy and Mañana relative to now, in Buenos Aires days', () => {
    expect(dayHeading(new Date('2026-12-14T23:00:00Z'), NOW)).toBe('Hoy');
    // 01:00Z on the 15th is still the 14th at night in Buenos Aires.
    expect(dayHeading(new Date('2026-12-15T01:00:00Z'), NOW)).toBe('Hoy');
    expect(dayHeading(new Date('2026-12-15T13:00:00Z'), NOW)).toBe('Mañana');
  });
  it('uses weekday and number further out', () => {
    expect(dayHeading(new Date('2026-12-17T13:00:00Z'), NOW)).toBe('Jueves 17');
  });
  it('uses the long form without a reference date', () => {
    expect(dayHeading(new Date('2026-12-14T13:00:00Z'))).toBe('Lunes 14 de diciembre');
  });
});

describe('groupByDay', () => {
  it('groups by day, sorts by time and labels relative to now', () => {
    const items = [
      { id: 'c', startsAt: '2026-12-16T13:00:00Z' },
      { id: 'b', startsAt: '2026-12-14T20:00:00Z' },
      { id: 'a', startsAt: '2026-12-14T16:00:00Z' },
    ];
    const groups = groupByDay(items, NOW);
    expect(groups.map((g) => [g.heading, g.sessions.map((s) => s.id)])).toEqual([
      ['Hoy', ['a', 'b']],
      ['Miércoles 16', ['c']],
    ]);
  });
  it('returns nothing for no items', () => {
    expect(groupByDay([])).toEqual([]);
  });
});
