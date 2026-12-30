import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';
import { useToast } from '@/ui/toast/ToastProvider';

import { disableThisDevice, enableThisDevice, readDeviceState } from './pushDevice';
import { PUSH_OWNER_KEY, type DeviceState } from './pushLogic';

export type PushDevice = {
  /** null while the browser is being asked. */
  state: DeviceState | null;
  busy: boolean;
  enable: () => Promise<boolean>;
  disable: () => Promise<void>;
};

/** This device's push state and the two actions on it. Reloads when any screen changes it. */
export function usePushDevice(): PushDevice {
  const userId = useUserId();
  const showToast = useToast();
  const version = usePrefsVersion();
  const [state, setState] = useState<DeviceState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    readDeviceState()
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch((cause: unknown) => console.error('No se pudo leer el estado de los avisos', cause));
    return () => {
      cancelled = true;
    };
  }, [version]);

  const enable = useCallback(async () => {
    if (busy) return false;
    setBusy(true);
    try {
      const allowed = await enableThisDevice(getSupabase());
      if (allowed && userId) await AsyncStorage.setItem(PUSH_OWNER_KEY, userId);
      if (allowed) showToast('Listo: te vamos a avisar en este dispositivo.', 'success');
      return allowed;
    } catch (cause) {
      console.error('No se pudieron activar los avisos', cause);
      showToast('No pudimos activar los avisos. Probá de nuevo en un rato.', 'error');
      return false;
    } finally {
      setBusy(false);
      notifyPrefsChanged();
    }
  }, [busy, showToast, userId]);

  const disable = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      await disableThisDevice(getSupabase());
      await AsyncStorage.removeItem(PUSH_OWNER_KEY);
    } catch (cause) {
      console.error('No se pudieron desactivar los avisos', cause);
      showToast('No pudimos desactivar los avisos. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
      notifyPrefsChanged();
    }
  }, [busy, showToast]);

  return { state, busy, enable, disable };
}
