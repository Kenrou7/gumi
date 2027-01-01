import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

import { isSnoozed, snoozeKey } from './planLogic';

/**
 * Whether the "near the limit" notice was closed less than `everyDays` days ago on this device
 * (null while it loads: show nothing, so a closed notice never flashes) and a function to close it.
 */
export function useNoticeSnooze(
  businessId: string,
  everyDays: number,
): [boolean | null, () => void] {
  const [snoozed, setSnoozed] = useState<boolean | null>(null);
  const prefsVersion = usePrefsVersion();

  useEffect(() => {
    let stale = false;
    AsyncStorage.getItem(snoozeKey(businessId))
      .then((stored) => {
        if (!stale) setSnoozed(isSnoozed(stored, everyDays, new Date()));
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer si se cerró el aviso de límite', error);
        if (!stale) setSnoozed(false);
      });
    return () => {
      stale = true;
    };
  }, [businessId, everyDays, prefsVersion]);

  const snooze = useCallback(() => {
    setSnoozed(true);
    AsyncStorage.setItem(snoozeKey(businessId), String(Date.now()))
      .then(() => notifyPrefsChanged())
      .catch((error: unknown) =>
        console.error('No se pudo guardar que se cerró el aviso de límite', error),
      );
  }, [businessId]);

  return [snoozed, snooze];
}
