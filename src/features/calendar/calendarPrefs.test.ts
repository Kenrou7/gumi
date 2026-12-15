import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_WEEK_START,
  loadWeekStart,
  parseWeekStart,
  saveWeekStart,
  WEEK_START_KEY,
} from './calendarPrefs';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
      setItem: jest.fn((k: string, v: string) => {
        store.set(k, v);
        return Promise.resolve();
      }),
    },
  };
});

describe('week start', () => {
  it('accepts only Monday (1) and Sunday (0)', () => {
    expect(parseWeekStart('1')).toBe(1);
    expect(parseWeekStart('0')).toBe(0);
    expect(parseWeekStart('6')).toBeNull();
    expect(parseWeekStart(null)).toBeNull();
  });

  it('defaults to Monday and remembers Sunday (a stored 0 is not "nothing stored")', async () => {
    expect(DEFAULT_WEEK_START).toBe(1);
    expect(await loadWeekStart()).toBe(1);
    await saveWeekStart(0);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(WEEK_START_KEY, '0');
    expect(await loadWeekStart()).toBe(0);
  });
});
