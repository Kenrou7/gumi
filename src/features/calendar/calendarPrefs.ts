import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

/** Day the calendar week starts on: 1 = Monday, 0 = Sunday (the `Date#getDay` numbers). */
export type WeekStart = 0 | 1;

export const DEFAULT_WEEK_START: WeekStart = 1;

/** Per device (AsyncStorage is device-local), like the appearance and the reminder. */
export const WEEK_START_KEY = 'gumi.weekStart';

/** Values are the stored strings: the segmented control works with string values. */
export const WEEK_START_OPTIONS: { value: '1' | '0'; label: string }[] = [
  { value: '1', label: 'Lunes' },
  { value: '0', label: 'Domingo' },
];

export function parseWeekStart(raw: string | null): WeekStart | null {
  if (raw === '1') return 1;
  if (raw === '0') return 0;
  return null;
}

export async function loadWeekStart(): Promise<WeekStart> {
  return parseWeekStart(await AsyncStorage.getItem(WEEK_START_KEY)) ?? DEFAULT_WEEK_START;
}

export async function saveWeekStart(weekStart: WeekStart): Promise<void> {
  await AsyncStorage.setItem(WEEK_START_KEY, String(weekStart));
  notifyPrefsChanged();
}

/** The remembered first day of the week (Monday until it loads) and a setter that remembers. */
export function useWeekStart(): [WeekStart, (weekStart: WeekStart) => void] {
  const [weekStart, setWeekStart] = useState<WeekStart>(DEFAULT_WEEK_START);
  const prefsVersion = usePrefsVersion();

  useEffect(() => {
    let stale = false;
    loadWeekStart()
      .then((stored) => {
        if (!stale) setWeekStart(stored);
      })
      .catch((error: unknown) => console.error('No se pudo leer el inicio de semana', error));
    return () => {
      stale = true;
    };
  }, [prefsVersion]);

  const choose = useCallback((next: WeekStart) => {
    setWeekStart(next);
    saveWeekStart(next).catch((error: unknown) =>
      console.error('No se pudo guardar el inicio de semana', error),
    );
  }, []);

  return [weekStart, choose];
}
