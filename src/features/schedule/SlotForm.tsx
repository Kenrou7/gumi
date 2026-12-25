import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { activityWord, type BusinessVocabulary } from '@/features/vocabulary/businessVocabulary';
import {
  useBusinessVocabulary,
  useInvalidateVocabulary,
} from '@/features/vocabulary/useBusinessVocabulary';
import { WordPicker } from '@/features/vocabulary/WordPicker';
import {
  DEFAULT_BOOKABLE,
  NEUTRAL_BOOKING,
  capitalize,
  sameWord,
  validateWord,
  type Word,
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

const BOOKABLE_PREVIEWS = [
  { template: 'Tu {word} fue cancelad{a/o}', count: 1 },
  { template: 'Te quedan {n} {word}', count: 3 },
] as const;

function initialBookable(slot: Slot | null, vocabulary: BusinessVocabulary): Word {
  if (slot) return activityWord(vocabulary, slot.activityId);
  return sameWord(vocabulary.bookable, NEUTRAL_BOOKING) ? DEFAULT_BOOKABLE : vocabulary.bookable;
}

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
  // A new schedule is named after what the shop books ("Turno", "Sesión"…) until the owner types.
  const [draft, setDraft] = useState<SlotDraft>(() =>
    slot
      ? slotToDraft(slot)
      : {
          ...EMPTY_SLOT,
          title: capitalize(initialBookable(null, vocabulary).singular),
          ...initial,
        },
  );
  // What is booked here: the slot's own word, else the shop's shared one, else the neutral "turno".
  const [word, setWord] = useState<Word>(() => initialBookable(slot, vocabulary));
  const [wordChanged, setWordChanged] = useState(false);
  useReportDirty({ draft, word }, onDirtyChange);
  const [errors, setErrors] = useState<SlotErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const found = validateSlot(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || validateWord(word) !== null) return;
    setBusy(true);
    try {
      const client = getSupabase();
      // An edited slot keeps its word unless the teacher changed it.
      if (slot) {
        const activityId = wordChanged
          ? await getOrCreateActivity(client, businessId, word)
          : undefined;
        await updateSlot(client, slot.id, draft, activityId);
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
      <WordPicker
        kind="bookable"
        label="Qué se reserva"
        value={word}
        onChange={(next) => {
          setWord(next);
          setWordChanged(true);
        }}
        previews={BOOKABLE_PREVIEWS}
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
