import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { approveRequest, rejectRequest } from './teacherApi';
import {
  DEFAULT_PACK_DAYS,
  DEFAULT_PACK_QUANTITY,
  describeTeacherError,
  validatePack,
  type PackDraft,
} from './teacherLogic';

type Props = {
  bookingId: string;
  fullName: string;
  /** Resolved (approved or rejected): show the message and reload whatever lists it. */
  onResolved: (message: string) => Promise<void>;
};

/** Approve a pending booking by loading a pack (quantity + days), or reject it. */
export function PendingActions({ bookingId, fullName, onResolved }: Props) {
  const showToast = useToast();
  const [draft, setDraft] = useState<PackDraft>({
    quantity: String(DEFAULT_PACK_QUANTITY),
    days: String(DEFAULT_PACK_DAYS),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof PackDraft, string>>>({});
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, doneMessage: string) {
    setBusy(true);
    try {
      await action();
      await onResolved(doneMessage);
    } catch (error) {
      console.error('No se pudo resolver la solicitud', error);
      showToast(describeTeacherError(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function approve() {
    const { value, errors: found } = validatePack(draft);
    setErrors(found);
    if (!value) return;
    void run(
      () => approveRequest(getSupabase(), bookingId, value),
      `Aprobamos a ${fullName} con ${value.quantity} ${value.quantity === 1 ? 'crédito' : 'créditos'}.`,
    );
  }

  return (
    <View className="gap-3 self-stretch">
      <View className="flex-row gap-3 self-stretch">
        <View className="flex-1">
          <TextField
            label="Créditos"
            keyboardType="number-pad"
            value={draft.quantity}
            error={errors.quantity}
            onChangeText={(quantity) => setDraft({ ...draft, quantity })}
          />
        </View>
        <View className="flex-1">
          <TextField
            label="Vencen en (días)"
            keyboardType="number-pad"
            value={draft.days}
            error={errors.days}
            onChangeText={(days) => setDraft({ ...draft, days })}
          />
        </View>
      </View>
      <Text className="font-body text-caption text-inkSoft">
        Al aprobar se confirma la reserva y se descuenta 1 crédito.
      </Text>
      <View className="flex-row gap-2">
        <Button label="Aprobar" loading={busy} onPress={approve} />
        <Button
          label="Rechazar"
          variant="ghost"
          disabled={busy}
          onPress={() =>
            void run(
              () => rejectRequest(getSupabase(), bookingId),
              `Rechazamos la solicitud de ${fullName}.`,
            )
          }
        />
      </View>
    </View>
  );
}
