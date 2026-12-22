import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

/** Minutes before the class that the calendar alarm rings, as a string ('0' = no alarm). */
export type ReminderChoice = '0' | '60' | '180' | '1440';

export const DEFAULT_REMINDER: ReminderChoice = '0';

/** Per device (AsyncStorage is device-local), like the appearance. */
export const REMINDER_KEY = 'gumi.calendarReminder';

export const REMINDER_OPTIONS: { value: ReminderChoice; label: string; text: string }[] = [
  { value: '0', label: 'Sin aviso', text: 'Sin aviso' },
  { value: '60', label: '1 hora antes', text: '1 hora' },
  { value: '180', label: '3 horas antes', text: '3 horas' },
  { value: '1440', label: '1 día antes', text: '1 día' },
];

export function parseReminder(raw: string | null): ReminderChoice | null {
  return REMINDER_OPTIONS.find((option) => option.value === raw)?.value ?? null;
}

/** Minutes to ring before the start; 0 means no alarm. */
export function reminderMinutes(choice: ReminderChoice): number {
  return Number(choice);
}

/**
 * Hint shown next to the Google Calendar button: its link cannot carry an alarm, so the person has
 * to set the chosen one on the event. Null when they chose no alarm.
 */
export function googleReminderHint(choice: ReminderChoice): string | null {
  if (choice === '0') return null;
  const label = REMINDER_OPTIONS.find((option) => option.value === choice)?.label.toLowerCase();
  return `Google usa tu aviso por defecto: cambialo a ${label} en el evento antes de guardarlo.`;
}

export async function loadReminder(): Promise<ReminderChoice> {
  return parseReminder(await AsyncStorage.getItem(REMINDER_KEY)) ?? DEFAULT_REMINDER;
}

export async function saveReminder(choice: ReminderChoice): Promise<void> {
  await AsyncStorage.setItem(REMINDER_KEY, choice);
  notifyPrefsChanged();
}

/** The remembered reminder (default until it loads) and a setter that remembers. */
export function useReminder(): [ReminderChoice, (choice: ReminderChoice) => void] {
  const [choice, setChoice] = useState<ReminderChoice>(DEFAULT_REMINDER);
  const prefsVersion = usePrefsVersion();

  useEffect(() => {
    let stale = false;
    loadReminder()
      .then((stored) => {
        if (!stale) setChoice(stored);
      })
      .catch((error: unknown) => console.error('No se pudo leer el recordatorio', error));
    return () => {
      stale = true;
    };
  }, [prefsVersion]);

  const choose = useCallback((next: ReminderChoice) => {
    setChoice(next);
    saveReminder(next).catch((error: unknown) =>
      console.error('No se pudo guardar el recordatorio', error),
    );
  }, []);

  return [choice, choose];
}
