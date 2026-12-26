import {
  QUICK_DURATIONS,
  formatDuration,
  isQuickOption,
  minutesFromParts,
  parseMinutes,
  partsFromMinutes,
} from './durationLogic';
import { hoursInOrder, joinTime, maskTime, parseTime, spokenTime } from './timeFieldLogic';

describe('maskTime', () => {
  it.each([
    ['1530', '15:30'],
    ['15.30', '15:30'],
    ['15:30', '15:30'],
    ['9', '9'],
    ['93', '93'],
    ['930', '09:30'],
    ['1', '1'],
    ['153045', '15:30'],
    ['', ''],
    ['ab1c5', '15'],
  ])('%s → %s', (typed, shown) => {
    expect(maskTime(typed)).toBe(shown);
  });
});

describe('time parts', () => {
  it('reads and joins a valid time', () => {
    expect(parseTime('09:05')).toEqual({ hour: 9, minute: 5 });
    expect(joinTime(9, 5)).toBe('09:05');
  });
  it('rejects half-written or out-of-range times', () => {
    expect(parseTime('9:05')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('12:60')).toBeNull();
    expect(parseTime('')).toBeNull();
  });
  it('speaks the time in words', () => {
    expect(spokenTime('09:00')).toBe('9 en punto');
    expect(spokenTime('15:30')).toBe('15 y 30');
    expect(spokenTime('15:05')).toBe('15 y 05');
    expect(spokenTime('')).toBe('Sin hora');
  });
  it('lists the 24 hours starting at working hours', () => {
    const hours = hoursInOrder();
    expect(hours).toHaveLength(24);
    expect(hours[0]).toBe(6);
    expect(hours[18]).toBe(0);
    expect(new Set(hours).size).toBe(24);
  });
});

describe('durations', () => {
  it('formats minutes as hours and minutes', () => {
    expect(formatDuration(75)).toBe('1 h 15 min');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(0)).toBe('0 min');
  });
  it('turns the hours and minutes boxes into stored minutes and back', () => {
    expect(minutesFromParts('1', '15')).toBe('75');
    expect(minutesFromParts('', '37')).toBe('37');
    expect(minutesFromParts('2', '')).toBe('120');
    expect(minutesFromParts('', '')).toBe('');
    expect(minutesFromParts('0', '75')).toBe('75');
    expect(partsFromMinutes('75')).toEqual({ hours: '1', minutes: '15' });
    expect(partsFromMinutes('')).toEqual({ hours: '', minutes: '' });
  });
  it('knows which values are quick options', () => {
    expect(isQuickOption('90', QUICK_DURATIONS)).toBe(true);
    expect(isQuickOption('37', QUICK_DURATIONS)).toBe(false);
    expect(isQuickOption('', QUICK_DURATIONS)).toBe(false);
    expect(parseMinutes('abc')).toBeNull();
  });
});
