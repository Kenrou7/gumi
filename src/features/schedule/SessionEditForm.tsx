import { phrase, type Word } from '@/features/vocabulary/vocabulary';

import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import type { CalendarSession } from './calendarLogic';
import { rescheduleSession } from './scheduleApi';
import {
  draftStart,
  rescheduleErrorMessage,
  sessionToDraft,
  validateSessionDraft,
  type SessionDraft,
  type SessionDraftErrors,
} from './sessionEditLogic';
import { useReportDirty } from './useReportDirty';

type Props = {
  session: CalendarSession;
  /** Prefill the hour (e.g. the schedule's new hour for a class that kept the old one). */
  suggestedTime?: string;
  /** What the shop calls this class ("clase", "sesión"…). */
  word: Word;
  onSaved: (message: string) => Promise<void>;
  onBack: () => void;
  /** Lets the modal ask before closing over unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
};

/** "Solo esta clase": date, hour, duration and capacity of one class. Bookings stay in it. */
export function SessionEditForm({
  session,
  word,
  suggestedTime,
  onSaved,
  onBack,
  onDirtyChange,
}: Props) {
  const showToast = useToast();
  const [draft, setDraft] = useState<SessionDraft>(() => ({
    ...sessionToDraft(session),
    ...(suggestedTime ? { startTime: suggestedTime } : {}),
  }));
  useReportDirty(draft, onDirtyChange);
  const [errors, setErrors] = useState<SessionDraftErrors>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const found = validateSessionDraft(draft, session.booked, Date.now(), word);
    setErrors(found);
    const startsAt = draftStart(draft);
    if (Object.keys(found).length > 0 || !startsAt) return;
    setBusy(true);
    try {
      await rescheduleSession(getSupabase(), session.id, {
        startsAt,
        durationMinutes: Number(draft.durationMinutes),
        capacity: Number(draft.capacity),
      });
      await onSaved(phrase('Guardamos el cambio de est{a/e} {word}.', word));
    } catch (error) {
      const known = rescheduleErrorMessage(error, word);
      if (!known) console.error('No se pudo cambiar el horario', error);
      showToast(
        known ?? phrase('No pudimos cambiar {la/el} {word}. Probá de nuevo.', word),
        'error',
      );
      setBusy(false);
    }
  }

  return (
    <View className="gap-3 self-stretch">
      <Text accessibilityRole="header" className="font-bodyBold text-body text-ink">
        {phrase('Solo est{a/e} {word}', word)}
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        El horario semanal no cambia. Las reservas se mantienen y, si alguien ya no puede venir,
        cancela sin perder el crédito.
      </Text>
      <TextField
        label="Fecha"
        hint="Ej.: 15/12/2026"
        value={draft.date}
        onChangeText={(date) => setDraft({ ...draft, date })}
        error={errors.date}
        keyboardType="numbers-and-punctuation"
        maxLength={10}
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
        label="Cupo"
        hint={`Hay ${session.booked} reservas: no puede ser menor.`}
        value={draft.capacity}
        onChangeText={(capacity) => setDraft({ ...draft, capacity })}
        error={errors.capacity}
        keyboardType="number-pad"
        maxLength={3}
      />
      <View className="flex-row gap-2">
        <Button label="Guardar cambio" loading={busy} onPress={() => void save()} />
        <Button label="Volver" variant="ghost" onPress={onBack} />
      </View>
    </View>
  );
}
