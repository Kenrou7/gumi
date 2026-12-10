import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { colors } from '@/design/tokens';

import { canCreateBusiness, canEnterArea, homePathFor } from './accessState';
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

  useEffect(() => {
    if (home !== null) router.replace(home);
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
