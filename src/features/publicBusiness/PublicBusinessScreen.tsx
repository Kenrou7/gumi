import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { bookActionFor } from './bookAction';
import { rememberPendingBusiness } from './pendingBusiness';
import {
  bookingErrorMessage,
  bookSession,
  joinBusiness,
  loadMyCredits,
  loadPublicBusiness,
  loadPublicSchedule,
  type PublicBusiness,
} from './publicApi';
import { SessionCard } from './SessionCard';
import { groupByDay, type PublicSession } from './weekView';

type Loaded =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'missing' }
  | {
      state: 'ready';
      business: PublicBusiness;
      sessions: PublicSession[];
      /** Valid credits of the signed-in student; null when not signed in as a student. */
      credits: number | null;
    };

function joinErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/limit reached/i.test(message)) return 'Este comercio no tiene más lugares para alumnos.';
  if (/blocked/i.test(message)) return 'No podés sumarte a este comercio.';
  return 'No pudimos sumarte. Probá de nuevo.';
}

/** Public page behind a business link/QR: the shop and its classes, visible without signing in. */
export function PublicBusinessScreen() {
  const params = useLocalSearchParams<{ slug: string }>();
  const slug = Array.isArray(params.slug) ? (params.slug[0] ?? '') : params.slug;
  return <BusinessSchedule slug={slug} />;
}

/** The shop and its bookable classes; shared by the public link and the student's Clases tab. */
export function BusinessSchedule({ slug }: { slug: string }) {
  const router = useRouter();
  const showToast = useToast();
  const { access } = useAuth();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A ref, not state: two taps in the same frame must not both start a booking.
  const booking = useRef(false);
  // A person signing in or out changes what "booked by me" means: reload with the new session.
  const identity = access.status;

  const fetchPage = useCallback(async (): Promise<Loaded> => {
    const client = getSupabase();
    const [business, sessions, credits] = await Promise.all([
      loadPublicBusiness(client, slug),
      loadPublicSchedule(client, slug),
      identity === 'ready' ? loadMyCredits(client, slug) : Promise.resolve(null),
    ]);
    return business ? { state: 'ready', business, sessions, credits } : { state: 'missing' };
  }, [slug, identity]);

  useEffect(() => {
    if (identity === 'loading') return;
    let cancelled = false;
    fetchPage()
      .then((page) => {
        if (!cancelled) setLoaded(page);
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer el comercio', error);
        if (!cancelled) setLoaded({ state: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPage, identity, attempt]);

  async function book(session: PublicSession) {
    const action = bookActionFor(access);
    if (action === 'wait') return;
    if (action === 'login' || action === 'onboarding') {
      // Sign-in / onboarding bring them back here (see AuthGate).
      await rememberPendingBusiness(slug);
      router.push(action === 'login' ? '/ingresar' : '/bienvenida');
      return;
    }
    if (booking.current) return;
    booking.current = true;
    setBookingId(session.id);
    try {
      await reserve(session);
    } finally {
      // The list may be stale after an error (e.g. the class just filled up): refresh quietly.
      await fetchPage()
        .then(setLoaded)
        .catch((error: unknown) => console.error('No se pudo refrescar', error));
      booking.current = false;
      setBookingId(null);
    }
  }

  async function reserve(session: PublicSession) {
    const client = getSupabase();
    try {
      await joinBusiness(client, slug);
    } catch (error) {
      console.error('No se pudo sumar al comercio', error);
      showToast(joinErrorMessage(error), 'error');
      return;
    }
    try {
      const { status } = await bookSession(client, session.id);
      showToast(
        status === 'confirmed'
          ? '¡Reservado! Te descontamos 1 crédito.'
          : 'Lugar guardado. Tu profe tiene que cargarte un pack para confirmarlo.',
        'success',
      );
    } catch (error) {
      console.error('No se pudo reservar', error);
      showToast(bookingErrorMessage(error), 'error');
    }
  }

  if (loaded.state === 'loading') {
    return (
      <Screen>
        <Text className="text-center font-body text-body text-inkSoft">Cargando…</Text>
      </Screen>
    );
  }
  if (loaded.state === 'failed') {
    return (
      <Screen>
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar este comercio.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
        </Card>
      </Screen>
    );
  }
  if (loaded.state === 'missing') {
    return (
      <Screen>
        <EmptyState
          title="No encontramos este comercio"
          body="Revisá que el link o el QR estén completos. Si sigue fallando, pedile uno nuevo a tu profe."
          action={{ label: 'Ir al inicio', onPress: () => router.replace('/') }}
        />
      </Screen>
    );
  }

  const { business, sessions } = loaded;
  const now = new Date();
  const days = groupByDay(sessions);
  const details = [business.address, business.contactPhone].filter((line) => line !== '');

  return (
    <Screen>
      <ScreenHeader title={business.name} subtitle={business.description || undefined} />
      {details.length > 0 ? (
        <Card>
          {details.map((line) => (
            <Text key={line} selectable className="font-body text-body text-ink">
              {line}
            </Text>
          ))}
        </Card>
      ) : null}
      {loaded.credits !== null ? (
        <Card>
          <Text
            accessibilityLabel={`Tus créditos: ${loaded.credits}`}
            className="font-bodyBold text-lead text-ink"
          >
            Tus créditos: {loaded.credits}
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            {loaded.credits > 0
              ? 'Cada reserva descuenta 1.'
              : 'Sin créditos tu reserva queda pendiente hasta que tu profe te cargue un pack.'}
          </Text>
        </Card>
      ) : null}
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Próximos horarios
      </Text>
      {days.length === 0 ? (
        <EmptyState
          title="Todavía no hay clases cargadas"
          body="Cuando el profe publique los horarios, los vas a ver acá."
        />
      ) : (
        days.map((day) => (
          <Card key={day.key}>
            <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
              {day.heading}
            </Text>
            <View className="gap-4">
              {day.sessions.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  now={now}
                  busy={bookingId === session.id}
                  onBook={() => void book(session)}
                />
              ))}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
