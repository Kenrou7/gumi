import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { deleteSlot } from './scheduleApi';
import { endTime, type Slot } from './scheduleLogic';

type Props = {
  slot: Slot;
  defaultCapacity: number;
  onEdit: () => void;
  onDeleted: () => Promise<void>;
};

export function SlotRow({ slot, defaultCapacity, onEdit, onDeleted }: Props) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await deleteSlot(getSupabase(), slot.id);
      await onDeleted();
    } catch (error) {
      console.error('No se pudo borrar el horario', error);
      showToast('No pudimos borrar el horario. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <View className="gap-2 self-stretch border-t border-hairline pt-3">
      <Text className="font-bodyStrong text-body text-ink">
        {slot.startTime} a {endTime(slot.startTime, slot.durationMinutes)} · {slot.title}
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        {slot.capacity ?? defaultCapacity} lugares
        {slot.capacity === null ? ' (cupo por defecto)' : ''}
      </Text>
      {confirming ? (
        <View className="gap-2">
          <Text className="font-body text-caption text-inkSoft">
            Se borra este horario y las clases futuras que no tengan reservas.
          </Text>
          <View className="flex-row gap-2">
            <Button label="Borrar horario" loading={busy} onPress={() => void remove()} />
            <Button label="Volver" variant="ghost" onPress={() => setConfirming(false)} />
          </View>
        </View>
      ) : (
        <View className="flex-row gap-2">
          <Button label="Editar" variant="secondary" onPress={onEdit} />
          <Button label="Borrar" variant="ghost" onPress={() => setConfirming(true)} />
        </View>
      )}
    </View>
  );
}
