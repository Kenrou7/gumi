import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  SESSION_CHECK_INTERVAL_MS,
  isSessionGone,
  shouldCheckSession,
  type CheckReason,
} from './sessionCheck';
import { SESSION_ENDED_NOTICE, setSessionNotice } from './sessionNotice';

/**
 * While signed in, asks the server whether the session still exists: on open, on coming back to
 * the app and every few minutes. If it was revoked elsewhere, signs out locally and leaves a notice.
 */
export function useSessionWatch(client: TypedSupabaseClient, signedIn: boolean): void {
  const lastCheckedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!signedIn) {
      lastCheckedAt.current = null;
      return;
    }
    let active = true;
    setSessionNotice(null);

    async function check(reason: CheckReason) {
      const now = Date.now();
      if (!shouldCheckSession(reason, now, lastCheckedAt.current)) return;
      lastCheckedAt.current = now;
      const { error } = await client.auth.getUser();
      if (!active || !isSessionGone(error)) return;
      setSessionNotice(SESSION_ENDED_NOTICE);
      // `local`: the server session is already gone, there is nothing left to revoke.
      await client.auth.signOut({ scope: 'local' });
    }
    const run = (reason: CheckReason) => {
      check(reason).catch((cause: unknown) => console.error('No se pudo revisar la sesión', cause));
    };

    run('start');
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') run('interval');
    }, SESSION_CHECK_INTERVAL_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run('resume');
    });
    // react-native-web only reports tab visibility: a window that regains focus counts too.
    const onFocus = () => run('resume');
    if (Platform.OS === 'web') window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      clearInterval(timer);
      appState.remove();
      if (Platform.OS === 'web') window.removeEventListener('focus', onFocus);
    };
  }, [client, signedIn]);
}
