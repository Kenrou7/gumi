import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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
  joinBusiness,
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
  | { state: 'ready'; business: PublicBusiness; sessions: PublicSession[] };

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
  const router = useRouter();
  const showToast = useToast();
  const { access } = useAuth();
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A person signing in or out changes what "booked by me" means: reload with the new session.
  const identity = access.status;

  const fetchPage = useCallback(async (): Promise<Loaded> => {
    const client = getSupabase();
    const [business, sessions] = await Promise.all([
      loadPublicBusiness(client, slug),
      loadPublicSchedule(client, slug),
    ]);
    return business ? { state: 'ready', business, sessions } : { state: 'missing' };
  }, [slug]);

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
    setBookingId(session.id);
    try {
      await joinBusiness(getSupabase(), slug);
      showToast('Ya sos parte de este comercio. Reservar llega muy pronto.', 'success');
      setLoaded(await fetchPage());
    } catch (error) {
      console.error('No se pudo sumar al comercio', error);
      showToast(joinErrorMessage(error), 'error');
    } finally {
      setBookingId(null);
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
