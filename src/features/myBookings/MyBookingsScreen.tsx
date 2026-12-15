import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { bookedClassToEvent } from '@/features/calendar/calendarEvent';
import { AddToCalendar } from '@/features/calendar/AddToCalendar';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { StatusChip } from '@/ui/StatusChip';
import { useToast } from '@/ui/toast/ToastProvider';

import { cancelBooking, loadMyBookings } from './bookingsApi';
import { CompanionEditor } from './CompanionEditor';
import {
  cancelBlockedReason,
  cancelErrorMessage,
  canCancel,
  creditsText,
  historyLabel,
  splitBookings,
  type MyBooking,
} from './bookingsLogic';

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

type UpcomingCardProps = {
  booking: MyBooking;
  now: Date;
  showBusiness: boolean;
  onCancelled: () => Promise<void>;
};

function UpcomingCard({ booking, now, showBusiness, onCancelled }: UpcomingCardProps) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const blocked = cancelBlockedReason(booking, now);

  async function cancel() {
    setBusy(true);
    try {
      await cancelBooking(getSupabase(), booking.bookingId);
      showToast(
        booking.status === 'confirmed'
          ? 'Cancelamos tu turno y te devolvimos el crédito.'
          : 'Cancelamos tu solicitud.',
        'success',
      );
      await onCancelled();
    } catch (error) {
      console.error('No se pudo cancelar el turno', error);
      showToast(cancelErrorMessage(error), 'error');
      setBusy(false);
    }
  }

  return (
    <Card>
      <View className="flex-row items-start justify-between gap-3 self-stretch">
        <View className="flex-1 gap-1">
          <Text className="font-bodyBold text-body text-ink">{booking.title}</Text>
          <Text className="font-body text-small text-inkSoft">
            {formatSessionStart(booking.startsAt)} · Con {booking.instructorName}
          </Text>
          {showBusiness ? (
            <Text className="font-body text-caption text-inkSoft">{booking.businessName}</Text>
          ) : null}
        </View>
        <StatusChip status={booking.status === 'pending' ? 'pending' : 'confirmed'} />
      </View>
      {booking.status === 'pending' ? (
        <Text className="font-body text-caption text-inkSoft">
          Tu profe tiene que cargarte créditos para confirmar el lugar.
        </Text>
      ) : (
        <AddToCalendar
          event={bookedClassToEvent({
            bookingId: booking.bookingId,
            className: booking.title,
            businessName: booking.businessName,
            businessAddress: booking.businessAddress,
            start: new Date(booking.startsAt),
            end: new Date(booking.endsAt),
          })}
        />
      )}
      {booking.status === 'confirmed' && booking.maxSeats > 1 ? (
        <CompanionEditor booking={booking} onSaved={onCancelled} />
      ) : null}
      {blocked ? <Text className="font-body text-caption text-inkSoft">{blocked}</Text> : null}
      {canCancel(booking, now) ? (
        confirming ? (
          <View className="gap-2">
            <Text className="font-body text-caption text-inkSoft">
              {booking.status === 'confirmed'
                ? 'Se libera tu lugar y recuperás el crédito.'
                : 'Se libera tu lugar.'}
            </Text>
            <View className="flex-row gap-2">
              <Button label="Sí, cancelar" loading={busy} onPress={() => void cancel()} />
              <Button
                label="Volver"
                variant="ghost"
                disabled={busy}
                onPress={() => setConfirming(false)}
              />
            </View>
          </View>
        ) : (
          <View className="flex-row">
            <Button label="Cancelar turno" variant="ghost" onPress={() => setConfirming(true)} />
          </View>
        )
      ) : null}
    </Card>
  );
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
        <UpcomingCard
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
