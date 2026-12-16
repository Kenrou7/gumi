import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  googleReminderHint,
  loadReminder,
  parseReminder,
  REMINDER_KEY,
  reminderMinutes,
  saveReminder,
} from './reminder';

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

describe('reminder', () => {
  it('accepts only the offered lead times', () => {
    expect(parseReminder('60')).toBe('60');
    expect(parseReminder('1440')).toBe('1440');
    expect(parseReminder('0')).toBe('0');
    expect(parseReminder('45')).toBeNull();
    expect(parseReminder(null)).toBeNull();
  });
  it('converts the choice to minutes', () => {
    expect(reminderMinutes('0')).toBe(0);
    expect(reminderMinutes('180')).toBe(180);
  });
  it('defaults to no alarm and remembers the choice', async () => {
    expect(await loadReminder()).toBe('0');
    await saveReminder('180');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(REMINDER_KEY, '180');
    expect(await loadReminder()).toBe('180');
  });
  it('builds the Google hint from the chosen reminder, none without alarm', () => {
    expect(googleReminderHint('0')).toBeNull();
    expect(googleReminderHint('60')).toContain('1 hora antes');
    expect(googleReminderHint('180')).toContain('3 horas antes');
    expect(googleReminderHint('1440')).toContain('1 día antes');
  });
  it('falls back to no alarm when the stored value is garbage', async () => {
    await AsyncStorage.setItem(REMINDER_KEY, 'soon');
    expect(await loadReminder()).toBe('0');
  });
});
