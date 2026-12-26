import { formatDay, monthGrid, monthOf, monthTitle, shiftMonth, spokenDay } from './dateFieldLogic';

describe('month maths', () => {
  it('moves across year edges', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth({ year: 2026, month: 5 }, -17)).toEqual({ year: 2024, month: 12 });
  });
  it('reads and names a month', () => {
    expect(monthOf('2026-12-25')).toEqual({ year: 2026, month: 12 });
    expect(monthTitle({ year: 2026, month: 12 })).toBe('diciembre 2026');
  });
});

describe('monthGrid', () => {
  it('starts on Monday and pads with null', () => {
    // 1 Dec 2026 is a Tuesday.
    const weeks = monthGrid({ year: 2026, month: 12 });
    expect(weeks[0]?.slice(0, 3)).toEqual([null, '2026-12-01', '2026-12-02']);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
  it('fits a 28-day month starting on Monday in four weeks', () => {
    // 1 Feb 2027 is a Monday.
    const weeks = monthGrid({ year: 2027, month: 2 });
    expect(weeks).toHaveLength(4);
    expect(weeks[0]?.[0]).toBe('2027-02-01');
  });
});

describe('labels', () => {
  it('formats a day for the field and for screen readers', () => {
    expect(formatDay('2026-12-24')).toBe('24/12/2026');
    expect(spokenDay('2026-12-05')).toBe('5 de diciembre de 2026');
  });
});
