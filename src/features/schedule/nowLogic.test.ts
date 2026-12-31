import {
  initialScrollMinutes,
  isNowMarker,
  isPastCell,
  isPastDay,
  msUntilNextMinute,
  showsNowLine,
  toMinute,
  visibleDays,
  withNowMarker,
} from './nowLogic';

// Wall-clock dates (local fields = Buenos Aires time). Sunday 20 Dec 2026.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);
const week = visibleDays(at(20, 12), 'week', 1); // Mon 14 → Sun 20
const nextWeek = visibleDays(at(21, 12), 'week', 1); // Mon 21 → Sun 27

describe('visibleDays', () => {
  it('is just the day on phones', () => {
    expect(visibleDays(at(20, 15, 30), 'day', 1)).toEqual([new Date(2026, 11, 20)]);
  });

  it('is the whole week from the chosen first day', () => {
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual(new Date(2026, 11, 14));
    expect(visibleDays(at(20, 12), 'week', 0)[0]).toEqual(new Date(2026, 11, 20));
  });
});

describe('isPastCell', () => {
  it('is past once its hour has ended, not while it is running', () => {
    expect(isPastCell(at(20, 9), at(20, 10, 0))).toBe(true);
    expect(isPastCell(at(20, 9), at(20, 9, 59))).toBe(false);
    expect(isPastCell(at(20, 10), at(20, 10, 30))).toBe(false);
    expect(isPastCell(at(21, 9), at(20, 10))).toBe(false);
  });
});

describe('isPastDay', () => {
  it('is true only for days before today', () => {
    expect(isPastDay(new Date(2026, 11, 19), at(20, 0, 1))).toBe(true);
    expect(isPastDay(new Date(2026, 11, 20), at(20, 23, 59))).toBe(false);
    expect(isPastDay(new Date(2026, 11, 21), at(20, 12))).toBe(false);
  });
});

describe('showsNowLine', () => {
  it('shows when today is on screen and now is inside the hours', () => {
    expect(showsNowLine(at(20, 18, 42), week, 6, 23)).toBe(true);
    expect(showsNowLine(at(20, 23, 59), week, 6, 23)).toBe(true);
  });

  it('hides on another week or outside the hours', () => {
    expect(showsNowLine(at(20, 18, 42), nextWeek, 6, 23)).toBe(false);
    expect(showsNowLine(at(20, 5, 59), week, 6, 23)).toBe(false);
    expect(showsNowLine(at(20, 22, 0), week, 6, 21)).toBe(false);
  });
});

describe('initialScrollMinutes', () => {
  const base = { days: week, minHour: 6, maxHour: 23, starts: [] };

  it('opens with now near the top and 45 minutes of context', () => {
    // 18:42 is 762 minutes from 06:00; minus 45.
    expect(initialScrollMinutes({ ...base, nowWall: at(20, 18, 42) })).toBe(717);
  });

  it('never scrolls above the top of the grid', () => {
    expect(initialScrollMinutes({ ...base, nowWall: at(20, 6, 20) })).toBe(0);
  });

  it('opens at the next class when now is before the grid', () => {
    const starts = [at(20, 10), at(20, 7, 30), at(19, 6)];
    // 07:30 is 90 minutes from 06:00; minus 15.
    expect(initialScrollMinutes({ ...base, nowWall: at(20, 3), starts })).toBe(75);
  });

  it('only looks at classes still on screen', () => {
    const starts = [at(21, 9)]; // next week
    expect(initialScrollMinutes({ ...base, nowWall: at(20, 3), starts })).toBe(120);
  });

  it('opens at the morning on another week', () => {
    expect(initialScrollMinutes({ ...base, days: nextWeek, nowWall: at(20, 18) })).toBe(120);
  });

  it('measures from a widened grid', () => {
    expect(initialScrollMinutes({ ...base, minHour: 5, nowWall: at(20, 5, 30) })).toBe(0);
    expect(initialScrollMinutes({ ...base, minHour: 9, nowWall: at(20, 7) })).toBe(0);
  });
});

describe('withNowMarker', () => {
  const ev = (hour: number) => ({ title: `${hour}`, start: at(20, hour), end: at(20, hour + 1) });

  it('slots the marker in start order, just after the current minute', () => {
    const items = withNowMarker([ev(9), ev(18), ev(20)], at(20, 18, 0));
    expect(items.map((item) => (isNowMarker(item) ? 'now' : item.title))).toEqual([
      '9',
      '18',
      'now',
      '20',
    ]);
    const marker = items[2]!;
    expect(marker.start.getTime()).toBe(at(20, 18).getTime() + 1);
    expect(marker.end).toEqual(marker.start);
  });

  it('goes last when every class already started', () => {
    const items = withNowMarker([ev(9)], at(20, 21, 15));
    expect(isNowMarker(items[1]!)).toBe(true);
  });

  it('ignores the seconds of now', () => {
    const items = withNowMarker([], new Date(2026, 11, 20, 18, 42, 37));
    expect(items[0]!.start.getTime()).toBe(at(20, 18, 42).getTime() + 1);
  });
});

describe('clock helpers', () => {
  it('waits until the next whole minute', () => {
    expect(msUntilNextMinute(new Date(Date.UTC(2026, 11, 20, 21, 42, 15, 500)))).toBe(44_500);
    expect(msUntilNextMinute(new Date(Date.UTC(2026, 11, 20, 21, 42)))).toBe(60_000);
  });

  it('drops seconds', () => {
    expect(toMinute(new Date(2026, 11, 20, 18, 42, 59))).toEqual(at(20, 18, 42));
  });
});
