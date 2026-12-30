import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { setAnalyticsUser, track } from '@/lib/analytics/analytics';
import { reportError, setMonitoringUser } from '@/lib/monitoring/sentry';
import { forgetThisDevice } from '@/features/push/pushDevice';
import { getSupabase } from '@/lib/supabase/client';

import type { AccessState } from './accessState';
import { loadAccessState, signOut as signOutApi } from './authApi';
import { useSessionWatch } from './useSessionWatch';
import { nameFromMetadata } from './validation';

type AuthContextValue = {
  access: AccessState;
  /** Re-reads profile and role (after onboarding, or when the role may have changed). */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** The signed-in user id, or null. Only meaningful once `access` left `loading`. */
export function useUserId(): string | null {
  return useContext(SessionContext)?.user.id ?? null;
}

/** The name the sign-in provider gave us (Google), or '' for email sign-ins. */
export function useProviderName(): string {
  return nameFromMetadata(useContext(SessionContext)?.user.user_metadata);
}

/** Email and sign-in provider (`email` for the code, `google`) of the current session. */
export function useSessionIdentity(): {
  email: string;
  provider: string | undefined;
  hasPassword: boolean;
  /** Providers linked to the account (`email`, `google`). */
  linkedProviders: string[];
} {
  const user = useContext(SessionContext)?.user;
  const provider = user?.app_metadata?.provider;
  return {
    email: user?.email ?? '',
    provider: typeof provider === 'string' ? provider : undefined,
    hasPassword: user?.user_metadata?.has_password === true,
    linkedProviders: (user?.identities ?? []).map((identity) => identity.provider),
  };
}

const SessionContext = createContext<Session | null>(null);

type LoadedAccount = { userId: string; state: AccessState };
type SessionState = { loaded: boolean; session: Session | null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = getSupabase();
  const [sessionState, setSessionState] = useState<SessionState>({ loaded: false, session: null });
  const [account, setAccount] = useState<LoadedAccount | null>(null);
  const userId = sessionState.session?.user.id ?? null;
  useSessionWatch(client, userId !== null);

  // Error reports carry the account id and nothing else about the person.
  useEffect(() => {
    setMonitoringUser(userId);
    setAnalyticsUser(userId);
  }, [userId]);

  useEffect(() => {
    // The persisted session (localStorage / AsyncStorage) restores asynchronously.
    // A restored session (page load) is not a sign-in; Supabase may repeat SIGNED_IN on tab focus.
    let lastUserId: string | null = null;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && session.user.id !== lastUserId) {
        track({ name: 'signed_in' });
      }
      lastUserId = session?.user.id ?? null;
      // Never await Supabase calls in here (deadlocks the auth lock): just record the session.
      setSessionState({ loaded: true, session });
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setAccount({ userId, state: await loadAccessState(client, userId) });
  }, [client, userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadAccessState(client, userId)
      .then((state) => {
        if (!cancelled) setAccount({ userId, state });
      })
      .catch((error: unknown) => {
        // Don't leave the user on a blank screen if the account can't be read.
        console.error('No se pudo leer la cuenta', error);
        reportError(error);
        if (!cancelled) setAccount({ userId, state: { status: 'signedOut' } });
      });
    return () => {
      cancelled = true;
    };
  }, [client, userId]);

  const access = useMemo<AccessState>(() => {
    if (sessionState.loaded && !userId) return { status: 'signedOut' };
    if (account && account.userId === userId) return account.state;
    return { status: 'loading' };
  }, [account, sessionState.loaded, userId]);

  const signOut = useCallback(async () => {
    // Before the session ends (the delete needs it): this device must not keep showing this
    // account's notices on a lock screen. A failure here must not trap the person signed in.
    await forgetThisDevice(client).catch((cause: unknown) =>
      console.error('No se pudo desactivar los avisos de este dispositivo', cause),
    );
    await signOutApi(client);
  }, [client]);
  const value = useMemo(() => ({ access, refresh, signOut }), [access, refresh, signOut]);

  return (
    <AuthContext.Provider value={value}>
      <SessionContext.Provider value={sessionState.session}>{children}</SessionContext.Provider>
    </AuthContext.Provider>
  );
}
