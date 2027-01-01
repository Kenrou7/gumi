import { useState } from 'react';
import { Text, View } from 'react-native';

import { cancelBooking } from '@/features/myBookings/bookingsApi';
import {
  cancelBlockedReason,
  cancelErrorMessage,
  canCancel,
  type MyBooking,
} from '@/features/myBookings/bookingsLogic';
import { ConfirmChoice } from '@/features/schedule/ConfirmChoice';
import { PanelModal } from '@/features/schedule/PanelModal';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';
import { StatusChip } from '@/ui/StatusChip';
import { useToast } from '@/ui/toast/ToastProvider';

type Props = {
  bookings: MyBooking[];
  now: Date;
  /** Section title, already worded with the shop's vocabulary. */
  heading: string;
  /** Runs after a cancel, to reload the page. */
  onCancelled: () => Promise<void>;
};

type RowProps = { booking: MyBooking; now: Date; onCancelled: () => Promise<void> };

/** One compact row: date, time and name; the cancel icon opens the same confirmation as Mis turnos. */
function BookingRow({ booking, now, onCancelled }: RowProps) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = booking.status === 'pending';
  const blocked = cancelBlockedReason(booking, now);

  async function cancel() {
    setBusy(true);
    try {
      await cancelBooking(getSupabase(), booking.bookingId);
      showToast(
        pending ? 'Cancelamos tu solicitud.' : 'Cancelamos tu reserva y te devolvimos el crédito.',
        'success',
      );
      await onCancelled();
    } catch (error) {
      console.error('No se pudo cancelar la reserva', error);
      showToast(cancelErrorMessage(error), 'error');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <View className="gap-2 border-b border-hairline pb-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-bodyStrong text-body text-ink">{booking.title}</Text>
          <Text className="font-body text-caption text-inkSoft">
            {formatSessionStart(booking.startsAt)}
          </Text>
        </View>
        <StatusChip status={pending ? 'pending' : 'confirmed'} />
        {canCancel(booking, now) ? (
          <IconButton
            icon="calendar-remove"
            label={`Cancelar ${booking.title}`}
            onPress={() => setConfirming(true)}
          />
        ) : null}
      </View>
      {pending ? (
        <Text className="font-body text-caption text-inkSoft">
          Pendiente: el comercio tiene que confirmar tu pago o cargarte un pack. Si no se resuelve,
          el lugar se libera 2 h antes.
        </Text>
      ) : null}
      {blocked ? <Text className="font-body text-caption text-inkSoft">{blocked}</Text> : null}
      {confirming ? (
        <PanelModal onClose={() => setConfirming(false)}>
          <View className="flex-row items-start justify-between gap-3">
            <Text accessibilityRole="header" className="flex-1 font-heading text-title text-ink">
              {`Cancelar ${booking.title}`}
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={() => setConfirming(false)} />
          </View>
          <ConfirmChoice
            message={pending ? 'Se libera tu lugar.' : 'Se libera tu lugar y recuperás el crédito.'}
            confirmLabel="Sí, cancelar"
            dismissLabel="No, dejarla"
            busy={busy}
            onConfirm={() => void cancel()}
            onDismiss={() => setConfirming(false)}
          />
        </PanelModal>
      ) : null}
    </View>
  );
}

/** My upcoming bookings at this shop, above the list of sessions to book. Nothing when there are none. */
export function MyUpcomingBookings({ bookings, now, heading, onCancelled }: Props) {
  if (bookings.length === 0) return null;
  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        {heading}
      </Text>
      <View className="gap-3">
        {bookings.map((booking) => (
          <BookingRow
            key={booking.bookingId}
            booking={booking}
            now={now}
            onCancelled={onCancelled}
          />
        ))}
      </View>
    </Card>
  );
}
