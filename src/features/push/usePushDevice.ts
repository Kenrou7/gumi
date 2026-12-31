import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';
import { useToast } from '@/ui/toast/ToastProvider';

import { disableThisDevice, enableThisDevice, readDeviceState, showTestNotice } from './pushDevice';
import { PUSH_OWNER_KEY, type DeviceState, type EnableResult } from './pushLogic';

export type PushDevice = {
  /** null while the browser is being asked. */
  state: DeviceState | null;
  busy: boolean;
  enable: () => Promise<EnableResult>;
  disable: () => Promise<void>;
  test: () => Promise<boolean | null>;
  /** Re-reads the permission, for after the person fixed it in the browser or the system. */
  refresh: () => void;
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

  const enable = useCallback(async (): Promise<EnableResult> => {
    if (busy) return 'ignored';
    setBusy(true);
    try {
      const result = await enableThisDevice(getSupabase());
      if (result === 'enabled') {
        if (userId) await AsyncStorage.setItem(PUSH_OWNER_KEY, userId);
        showToast('Listo: te vamos a avisar en este dispositivo.', 'success');
      }
      return result;
    } catch (cause) {
      console.error('No se pudieron activar los avisos', cause);
      showToast('No pudimos activar los avisos. Probá de nuevo en un rato.', 'error');
      return 'ignored';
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

  /** true: the browser took the test notice (if it is not on screen, the system hides it). */
  const test = useCallback(async (): Promise<boolean | null> => {
    try {
      return await showTestNotice();
    } catch (cause) {
      console.error('No se pudo mostrar el aviso de prueba', cause);
      return null;
    }
  }, []);

  return { state, busy, enable, disable, test, refresh: notifyPrefsChanged };
}
