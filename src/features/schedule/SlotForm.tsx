import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  useBusinessVocabulary,
  useInvalidateVocabulary,
} from '@/features/vocabulary/useBusinessVocabulary';
import {
  DEFAULT_BOOKABLE,
  NEUTRAL_BOOKING,
  capitalize,
  sameWord,
} from '@/features/vocabulary/vocabulary';
import { getOrCreateActivity } from '@/features/vocabulary/vocabularyApi';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { createSlot, updateSlot } from './scheduleApi';
import { useReportDirty } from './useReportDirty';
import {
  EMPTY_SLOT,
  WEEKDAYS,
  slotToDraft,
  validateSlot,
  type Slot,
  type SlotDraft,
  type SlotErrors,
} from './scheduleLogic';

type Props = {
  businessId: string;
  instructorId: string;
  /** null = creating a new slot. */
  slot: Slot | null;
  /** Prefilled fields when creating (e.g. the day and hour of a tapped calendar cell). */
  initial?: Partial<SlotDraft>;
  defaultCapacity: number;
  onDone: () => Promise<void>;
  onCancel: () => void;
  /** Lets the modal ask before closing over unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
};

export function SlotForm({
  businessId,
  instructorId,
  slot,
  initial,
  defaultCapacity,
  onDone,
  onCancel,
  onDirtyChange,
}: Props) {
  const showToast = useToast();
  const invalidateVocabulary = useInvalidateVocabulary();
  const vocabulary = useBusinessVocabulary(businessId);
  // A new schedule uses the shop's word (else the neutral "turno") and is named after it until the owner types.
  const word = sameWord(vocabulary.bookable, NEUTRAL_BOOKING)
    ? DEFAULT_BOOKABLE
    : vocabulary.bookable;
  const [draft, setDraft] = useState<SlotDraft>(() =>
    slot ? slotToDraft(slot) : { ...EMPTY_SLOT, title: capitalize(word.singular), ...initial },
  );
  useReportDirty({ draft }, onDirtyChange);
  const [errors, setErrors] = useState<SlotErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const found = validateSlot(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const client = getSupabase();
      // The word is edited only in the shop's data: an edited slot keeps its own.
      if (slot) {
        await updateSlot(client, slot.id, draft);
      } else {
        const activityId = await getOrCreateActivity(client, businessId, word);
        await createSlot(client, businessId, instructorId, draft, activityId);
      }
      await invalidateVocabulary();
      await onDone();
    } catch (error) {
      console.error('No se pudo guardar el horario', error);
      showToast('No pudimos guardar el horario. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <View className="gap-3 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">Día</Text>
      <View className="flex-row flex-wrap gap-2">
        {WEEKDAYS.map((day) => {
          const selected = draft.weekday === day.value;
          return (
            <Pressable
              key={day.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={day.label}
              onPress={() => setDraft({ ...draft, weekday: day.value })}
              className={`min-h-touch min-w-chip items-center justify-center rounded-pill border-2 px-3 ${
                selected ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface'
              }`}
            >
              <Text
                className={`font-bodyStrong text-small ${selected ? 'text-white' : 'text-ink'}`}
              >
                {day.short}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextField
        label="Nombre del horario"
        value={draft.title}
        onChangeText={(title) => setDraft({ ...draft, title })}
        error={errors.title}
      />
      <TextField
        label="Hora de inicio"
        hint="Ej.: 18:30"
        value={draft.startTime}
        onChangeText={(startTime) => setDraft({ ...draft, startTime })}
        error={errors.startTime}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
      />
      <TextField
        label="Duración (minutos)"
        value={draft.durationMinutes}
        onChangeText={(durationMinutes) => setDraft({ ...draft, durationMinutes })}
        error={errors.durationMinutes}
        keyboardType="number-pad"
        maxLength={3}
      />
      <TextField
        label="Cupo de este horario"
        hint={`Opcional. Vacío = ${defaultCapacity} lugares (el cupo por defecto).`}
        value={draft.capacity}
        onChangeText={(capacity) => setDraft({ ...draft, capacity })}
        error={errors.capacity}
        keyboardType="number-pad"
        maxLength={3}
      />
      <View className="flex-row gap-2">
        <Button label="Guardar horario" loading={busy} onPress={() => void save()} />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}
