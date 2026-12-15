import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

export type ViewMode = 'calendar' | 'list';
export type ViewSide = 'teacher' | 'student';

/** Teachers start on the calendar, students on the list (no hours grid to read on a phone). */
export const DEFAULT_VIEW: Record<ViewSide, ViewMode> = {
  teacher: 'calendar',
  student: 'list',
};

export function parseViewMode(raw: string | null): ViewMode | null {
  return raw === 'calendar' || raw === 'list' ? raw : null;
}

/** What Ajustes offers: a fixed view, or "auto" = the per-side default above. */
export type DefaultViewChoice = ViewMode | 'auto';

export const DEFAULT_VIEW_CHOICE: DefaultViewChoice = 'auto';

/** Per device, like the other settings. */
export const DEFAULT_VIEW_KEY = 'gumi.classView.default';

export const DEFAULT_VIEW_OPTIONS: { value: DefaultViewChoice; label: string }[] = [
  { value: 'auto', label: 'Automática' },
  { value: 'calendar', label: 'Calendario' },
  { value: 'list', label: 'Lista' },
];

export function parseDefaultViewChoice(raw: string | null): DefaultViewChoice | null {
  return raw === 'auto' ? raw : parseViewMode(raw);
}

/** Per account and device (AsyncStorage is device-local); signed-out visitors share one key. */
export function viewModeKey(side: ViewSide, userId: string | null): string {
  return `gumi.classView.${side}.${userId ?? 'anon'}`;
}

export async function loadDefaultViewChoice(): Promise<DefaultViewChoice> {
  const stored = parseDefaultViewChoice(await AsyncStorage.getItem(DEFAULT_VIEW_KEY));
  return stored ?? DEFAULT_VIEW_CHOICE;
}

/**
 * Changing the default also forgets the views picked with the switch; otherwise the remembered
 * choice would still win and the setting would look broken.
 */
export async function saveDefaultViewChoice(
  choice: DefaultViewChoice,
  userId: string | null,
): Promise<void> {
  await AsyncStorage.setItem(DEFAULT_VIEW_KEY, choice);
  await Promise.all(
    (['teacher', 'student'] as const).map((side) =>
      AsyncStorage.removeItem(viewModeKey(side, userId)),
    ),
  );
  notifyPrefsChanged();
}

/** Remembered pick, else the chosen default, else the one for this side. */
export async function loadViewMode(side: ViewSide, userId: string | null): Promise<ViewMode> {
  const stored = parseViewMode(await AsyncStorage.getItem(viewModeKey(side, userId)));
  if (stored) return stored;
  const choice = await loadDefaultViewChoice();
  return choice === 'auto' ? DEFAULT_VIEW[side] : choice;
}

export function useDefaultViewChoice(
  userId: string | null,
): [DefaultViewChoice, (choice: DefaultViewChoice) => void] {
  const [choice, setChoice] = useState<DefaultViewChoice>(DEFAULT_VIEW_CHOICE);

  useEffect(() => {
    let stale = false;
    loadDefaultViewChoice()
      .then((stored) => {
        if (!stale) setChoice(stored);
      })
      .catch((error: unknown) => console.error('No se pudo leer la vista por defecto', error));
    return () => {
      stale = true;
    };
  }, []);

  const choose = useCallback(
    (next: DefaultViewChoice) => {
      setChoice(next);
      saveDefaultViewChoice(next, userId).catch((error: unknown) =>
        console.error('No se pudo guardar la vista por defecto', error),
      );
    },
    [userId],
  );

  return [choice, choose];
}

export async function saveViewMode(
  side: ViewSide,
  userId: string | null,
  mode: ViewMode,
): Promise<void> {
  await AsyncStorage.setItem(viewModeKey(side, userId), mode);
  notifyPrefsChanged();
}

/** The remembered view (default until the stored choice loads) and a setter that remembers. */
export function useViewMode(
  side: ViewSide,
  userId: string | null,
): [ViewMode, (m: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(DEFAULT_VIEW[side]);
  const prefsVersion = usePrefsVersion();

  useEffect(() => {
    let stale = false;
    loadViewMode(side, userId)
      .then((stored) => {
        if (!stale) setMode(stored);
      })
      .catch((error: unknown) => console.error('No se pudo leer la vista elegida', error));
    return () => {
      stale = true;
    };
  }, [side, userId, prefsVersion]);

  const choose = useCallback(
    (next: ViewMode) => {
      setMode(next);
      saveViewMode(side, userId, next).catch((error: unknown) =>
        console.error('No se pudo guardar la vista elegida', error),
      );
    },
    [side, userId],
  );

  return [mode, choose];
}
