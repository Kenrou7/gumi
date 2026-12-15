import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { loadMyBookings } from './bookingsApi';
import { BookingCard } from './BookingCard';
import { creditsText, historyLabel, splitBookings, type MyBooking } from './bookingsLogic';

type Loaded = { bookings: MyBooking[]; businesses: MyBusiness[] };
type State =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'no-business' }
  | { status: 'ready'; data: Loaded };

/** Bookings of every shop where the account is a student (never one it teaches at). */
async function loadAll(): Promise<Loaded | null> {
  const client = getSupabase();
  const businesses = await loadMyBusinesses(client);
  if (businesses.length === 0) return null;
  const perShop = await Promise.all(businesses.map((b) => loadMyBookings(client, b.slug)));
  return { bookings: perShop.flat(), businesses };
}

type HistoryProps = { history: MyBooking[]; showBusiness: boolean };

function HistorySection({ history, showBusiness }: HistoryProps) {
  const [open, setOpen] = useState(false);
  if (history.length === 0) return null;
  return (
    <View className="gap-3 self-stretch">
      <Button
        label={open ? 'Ocultar historial' : `Historial (${history.length})`}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <Card>
          {history.map((booking) => (
            <View key={booking.bookingId} className="gap-1 border-b border-hairline pb-3">
              <Text className="font-bodyStrong text-body text-ink">{booking.title}</Text>
              <Text className="font-body text-caption text-inkSoft">
                {formatSessionStart(booking.startsAt)} · Con {booking.instructorName} ·{' '}
                {historyLabel(booking)}
                {showBusiness ? ` · ${booking.businessName}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

/** Student's bookings: upcoming first with credits left, cancel, calendar; folded history. */
export function MyBookingsScreen() {
  const [state, setState] = useState<State>({ status: 'loading' });
  // Re-read at every reload so deadlines are judged against the current time.
  const [now, setNow] = useState(() => new Date());

  const reload = useCallback(async () => {
    try {
      const data = await loadAll();
      setNow(new Date());
      setState(data ? { status: 'ready', data } : { status: 'no-business' });
    } catch (error) {
      console.error('No se pudieron cargar tus turnos', error);
      setState({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void reload();
  }, [reload]);

  const showBusiness = state.status === 'ready' && state.data.businesses.length > 1;
  const onlyBusiness = state.status === 'ready' && !showBusiness ? state.data.businesses[0] : null;
  const split = state.status === 'ready' ? splitBookings(state.data.bookings, now) : null;

  return (
    <Screen>
      <ScreenHeader
        title="Mis turnos"
        subtitle={onlyBusiness ? creditsText(onlyBusiness.credits) : 'Tus reservas.'}
      />
      {state.status === 'failed' ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tus turnos.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
        </Card>
      ) : null}
      {state.status === 'no-business' ? (
        <EmptyState
          title="Todavía no estás en ningún comercio"
          body="Escaneá el QR o abrí el link que te pasó tu profe para sumarte."
        />
      ) : null}
      {showBusiness && state.status === 'ready' ? (
        <Card>
          {state.data.businesses.map((business) => (
            <Text key={business.businessId} className="font-body text-body text-ink">
              {business.name}: {creditsText(business.credits)}
            </Text>
          ))}
        </Card>
      ) : null}
      {split && split.upcoming.length === 0 ? (
        <EmptyState
          title="No tenés turnos reservados"
          body="Reservá una clase desde la pestaña Clases y aparece acá."
          flavor="mintSoft"
        />
      ) : null}
      {split?.upcoming.map((booking) => (
        <BookingCard
          key={booking.bookingId}
          booking={booking}
          now={now}
          showBusiness={showBusiness}
          onCancelled={reload}
        />
      ))}
      {split ? <HistorySection history={split.history} showBusiness={showBusiness} /> : null}
    </Screen>
  );
}
