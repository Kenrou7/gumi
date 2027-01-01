import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';
import { QuantityStepper } from '@/ui/QuantityStepper';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { setBookingSeats } from './bookingsApi';
import { companionText, seatsErrorMessage, type MyBooking } from './bookingsLogic';

const MAX_COMPANION_LENGTH = 60;

type Props = { booking: MyBooking; onSaved: () => Promise<void> };

/**
 * "Vas con…" of a booking paid with a pack for several people: how many go and who. Sharing
 * the credit is free, so it only changes the places the class holds for them.
 */
export function CompanionEditor({ booking, onSaved }: Props) {
  const showToast = useToast();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seats, setSeats] = useState(Math.max(booking.seats, 2));
  const [name, setName] = useState(booking.companionName ?? '');
  const current = companionText(booking);

  async function save(nextSeats: number, nextName: string) {
    setBusy(true);
    try {
      await setBookingSeats(getSupabase(), booking.bookingId, nextSeats, nextName);
      showToast(nextSeats > 1 ? 'Listo, guardamos con quién vas.' : 'Vas solo/a.', 'success');
      setEditing(false);
      await onSaved();
    } catch (error) {
      console.error('No se pudo guardar el acompañante', error);
      showToast(seatsErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-2">
      {current ? <Text className="font-bodyStrong text-small text-ink">{current}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={current ? 'Cambiar acompañante' : 'Sumar acompañante'}
          variant="secondary"
          accessibilityHint="Tu pack deja ir a más de una persona"
          onPress={() => setEditing(true)}
        />
        {current ? (
          <Button
            label="Voy solo/a"
            variant="ghost"
            loading={busy}
            onPress={() => void save(1, '')}
          />
        ) : null}
      </View>
      {editing ? (
        <PanelModal onClose={busy ? () => undefined : () => setEditing(false)}>
          <ModalHeader
            title={current ? 'Cambiar acompañante' : 'Sumar acompañante'}
            disabled={busy}
            onClose={() => setEditing(false)}
          />
          {booking.maxSeats > 2 ? (
            <QuantityStepper
              label="Cantidad de personas"
              min={2}
              max={booking.maxSeats}
              value={seats}
              onChange={setSeats}
            />
          ) : null}
          <TextField
            label={
              seats > 2
                ? 'Nombres de quienes van con vos (opcional)'
                : 'Nombre de tu acompañante (opcional)'
            }
            hint="El comercio lo ve en la lista. Tu crédito es el mismo."
            value={name}
            onChangeText={setName}
            maxLength={MAX_COMPANION_LENGTH}
          />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Guardar" loading={busy} onPress={() => void save(seats, name)} />
            <Button
              label="Volver"
              variant="ghost"
              disabled={busy}
              onPress={() => setEditing(false)}
            />
          </View>
        </PanelModal>
      ) : null}
    </View>
  );
}
