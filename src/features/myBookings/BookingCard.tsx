import { useState } from 'react';
import { Text, View } from 'react-native';

import { AddToCalendar } from '@/features/calendar/AddToCalendar';
import { bookedClassToEvent } from '@/features/calendar/calendarEvent';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { StatusChip } from '@/ui/StatusChip';
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { cancelBooking } from './bookingsApi';
import { CompanionEditor } from './CompanionEditor';
import {
  cancelBlockedReason,
  cancelErrorMessage,
  canCancel,
  type MyBooking,
} from './bookingsLogic';

type BookingCardProps = {
  booking: MyBooking;
  now: Date;
  /** Shows the shop name (an account in several shops). */
  showBusiness: boolean;
  /** Makes the shop name a link to its page. */
  businessSlug?: string;
  /** Runs after a cancel or a companion change, to reload the bookings. */
  onCancelled: () => Promise<void>;
};

/** One upcoming booking: status, calendar, companion and cancel (shared by Mis turnos and the Agenda). */
export function BookingCard({
  booking,
  now,
  showBusiness,
  businessSlug,
  onCancelled,
}: BookingCardProps) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const blocked = cancelBlockedReason(booking, now);
  const pending = booking.status === 'pending';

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
          {businessSlug ? (
            <TextLink standalone label={booking.businessName} href={`/${businessSlug}`} />
          ) : showBusiness ? (
            <Text className="font-body text-caption text-inkSoft">{booking.businessName}</Text>
          ) : null}
        </View>
        <StatusChip status={pending ? 'pending' : 'confirmed'} />
      </View>
      {pending ? (
        <Text className="font-body text-caption text-inkSoft">
          Tu profe tiene que cargarte créditos para confirmar el lugar.
        </Text>
      ) : null}
      <AddToCalendar
        event={bookedClassToEvent({
          bookingId: booking.bookingId,
          // A pending spot may not hold: the calendar entry says so.
          className: pending ? `${booking.title} (pendiente)` : booking.title,
          businessName: booking.businessName,
          businessAddress: booking.businessAddress,
          start: new Date(booking.startsAt),
          end: new Date(booking.endsAt),
        })}
      />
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
