import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useColors } from '@/design/ThemeProvider';
import { LegalUpdateModal } from '@/features/legal/LegalUpdateModal';
import { takePendingBooking } from '@/features/publicBusiness/pendingBusiness';

import {
  canCreateBusiness,
  destinationFor,
  homeChangeTarget,
  homePathFor,
  isPublicRoute,
  personalScreenToRestore,
  type PendingArrival,
} from './accessState';
import { useAuth } from './AuthProvider';
import { takeTeachIntent } from './teachIntent';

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
  const onPublicPage = isPublicRoute(useSegments());
  const onPublicPageRef = useRef(onPublicPage);
  useEffect(() => {
    onPublicPageRef.current = onPublicPage;
  }, [onPublicPage]);

  // Same idea for Perfil/Ajustes: switching side there must not move you to the side's home.
  const segmentsRef = useRef<readonly string[]>([]);
  const segments = useSegments();
  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  // Where the page was opened from (a saved /perfil link). The router can briefly report the tab
  // it lands on by default while the area's screens unlock, which used to bounce Perfil home.
  const entryRef = useRef<string[] | null>(addressSegments());

  useEffect(() => {
    if (home === null || onPublicPageRef.current) return;
    let cancelled = false;
    // Someone who said "dar clases" at sign-up goes to create their business; someone who tried
    // to book from a business link returns to it once their account is ready.
    const pending = access.status === 'ready' ? takePendingArrival() : Promise.resolve(null);
    void pending.then((arrival) => {
      if (cancelled) return;
      // On a cold load the router may not have reported its segments yet (slow devices): the
      // address bar already knows where the person is, so a saved /perfil link isn't bounced home.
      const entry = entryRef.current;
      entryRef.current = null;
      const live = segmentsRef.current.length > 0 ? segmentsRef.current : addressSegments();
      const known = entry && entry.length > 0 ? entry : live;
      const stay = arrival ? home : homeChangeTarget(access, known, home);
      if (stay) {
        router.replace(destinationFor(access, stay, arrival));
        return;
      }
      const restore = entry ? personalScreenToRestore(entry, segmentsRef.current) : null;
      if (restore) router.replace(restore);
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
    <>
      <AppStack />
      {access.status === 'ready' && access.legalPending ? (
        <LegalUpdateModal pledgeRequired={access.legalPending.pledgeRequired} />
      ) : null}
    </>
  );
}

function AppStack() {
  const colors = useColors();
  const { access } = useAuth();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
      <Stack.Protected guard={access.status === 'signedOut'}>
        <Stack.Screen name="index" />
        <Stack.Screen name="ingresar" />
      </Stack.Protected>
      <Stack.Protected guard={access.status === 'needsOnboarding'}>
        <Stack.Screen name="bienvenida" />
      </Stack.Protected>
      <Stack.Protected guard={access.status === 'deactivated'}>
        <Stack.Screen name="reactivar" />
      </Stack.Protected>
      <Stack.Protected guard={canCreateBusiness(access)}>
        <Stack.Screen name="comercio/nuevo" />
      </Stack.Protected>
      {/* Role areas, Explorar and business links: each area guards itself (see AppTabs). */}
      <Stack.Screen name="(app)" />
    </Stack>
  );
}

/**
 * The teaching answer goes first; a pending booking then stays stored and is finished on the
 * next arrival (once the business exists, a teacher can still book elsewhere).
 */
async function takePendingArrival(): Promise<PendingArrival> {
  if (await takeTeachIntent()) return 'teach';
  return takePendingBooking();
}

/** Path segments from the browser's address (web only; native has no address bar). */
function addressSegments(): string[] {
  if (typeof window === 'undefined' || !window.location) return [];
  return window.location.pathname.split('/').filter(Boolean);
}
