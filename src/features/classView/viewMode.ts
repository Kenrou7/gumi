import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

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

/** Per account and device (AsyncStorage is device-local); signed-out visitors share one key. */
export function viewModeKey(side: ViewSide, userId: string | null): string {
  return `gumi.classView.${side}.${userId ?? 'anon'}`;
}

export async function loadViewMode(side: ViewSide, userId: string | null): Promise<ViewMode> {
  const stored = parseViewMode(await AsyncStorage.getItem(viewModeKey(side, userId)));
  return stored ?? DEFAULT_VIEW[side];
}

export async function saveViewMode(
  side: ViewSide,
  userId: string | null,
  mode: ViewMode,
): Promise<void> {
  await AsyncStorage.setItem(viewModeKey(side, userId), mode);
}

/** The remembered view (default until the stored choice loads) and a setter that remembers. */
export function useViewMode(
  side: ViewSide,
  userId: string | null,
): [ViewMode, (m: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(DEFAULT_VIEW[side]);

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
  }, [side, userId]);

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
