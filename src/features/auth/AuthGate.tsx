import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { colors } from '@/design/tokens';
import { takePendingBooking } from '@/features/publicBusiness/pendingBusiness';

import {
  canCreateBusiness,
  canEnterArea,
  destinationFor,
  homePathFor,
  isPublicRoute,
} from './accessState';
import { useAuth } from './AuthProvider';

/**
 * The app's navigator with route guards: login screens only when signed out, onboarding only
 * when the profile is incomplete, and each role area only for the right role. Whenever the
 * access state changes (signed in, signed out, onboarding done) it moves you to your home.
 */
export function AuthGate() {
  const { access } = useAuth();
  const router = useRouter();
  const home = homePathFor(access);
  // Business links (/<slug>) and Explorar are public: opening one must not bounce you to your
  // home. Read through a ref so that leaving the page later doesn't re-trigger the redirect below.
  const onPublicPage = isPublicRoute(useSegments()[0]);
  const onPublicPageRef = useRef(onPublicPage);
  useEffect(() => {
    onPublicPageRef.current = onPublicPage;
  }, [onPublicPage]);

  useEffect(() => {
    if (home === null || onPublicPageRef.current) return;
    let cancelled = false;
    // Someone who tried to book from a business link returns to it once their account is ready.
    const pending = access.status === 'ready' ? takePendingBooking() : Promise.resolve(null);
    void pending.then((booking) => {
      if (!cancelled) router.replace(destinationFor(access, home, booking));
    });
    return () => {
      cancelled = true;
    };
    // `access` is read only through `home`'s transitions: re-running on every access object would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, router]);

  // The session is still being restored: render nothing instead of flashing the login.
  if (home === null) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={access.status === 'signedOut'}>
        <Stack.Screen name="index" />
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
      <Stack.Protected guard={access.status === 'needsOnboarding'}>
        <Stack.Screen name="bienvenida" />
      </Stack.Protected>
      <Stack.Protected guard={canEnterArea(access, 'alumno')}>
        <Stack.Screen name="alumno" />
      </Stack.Protected>
      <Stack.Protected guard={canCreateBusiness(access)}>
        <Stack.Screen name="comercio/nuevo" />
      </Stack.Protected>
      <Stack.Protected guard={canEnterArea(access, 'profe')}>
        <Stack.Screen name="profe" />
      </Stack.Protected>
    </Stack>
  );
}
