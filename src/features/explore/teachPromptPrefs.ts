import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

/** Per device (AsyncStorage is device-local): closing the card is forever on this device. */
export const TEACH_PROMPT_DISMISSED_KEY = 'gumi.teachPromptDismissed';

export async function loadTeachPromptDismissed(): Promise<boolean> {
  return (await AsyncStorage.getItem(TEACH_PROMPT_DISMISSED_KEY)) === '1';
}

export async function dismissTeachPrompt(): Promise<void> {
  await AsyncStorage.setItem(TEACH_PROMPT_DISMISSED_KEY, '1');
  notifyPrefsChanged();
}

/**
 * Whether the "¿Das clases?" card was closed (null while it loads: show nothing, so a closed card
 * never flashes) and a function to close it.
 */
export function useTeachPromptDismissed(): [boolean | null, () => void] {
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const prefsVersion = usePrefsVersion();

  useEffect(() => {
    let stale = false;
    loadTeachPromptDismissed()
      .then((stored) => {
        if (!stale) setDismissed(stored);
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer si se cerró la tarjeta de dar clases', error);
        if (!stale) setDismissed(false);
      });
    return () => {
      stale = true;
    };
  }, [prefsVersion]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    dismissTeachPrompt().catch((error: unknown) =>
      console.error('No se pudo guardar que se cerró la tarjeta de dar clases', error),
    );
  }, []);

  return [dismissed, dismiss];
}
