import { useState } from 'react';

import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { saveDefaultCapacity } from './scheduleApi';
import { validateDefaultCapacity } from './scheduleLogic';

type Props = { businessId: string; initial: number; onSaved: () => Promise<void> };

/** One capacity for every class; each schedule slot can override it. */
export function DefaultCapacityCard({ businessId, initial, onSaved }: Props) {
  const showToast = useToast();
  const { bookable } = useBusinessVocabulary(businessId);
  const [value, setValue] = useState(String(initial));
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function save() {
    const found = validateDefaultCapacity(value);
    setError(found);
    if (found) return;
    setBusy(true);
    try {
      await saveDefaultCapacity(getSupabase(), businessId, Number(value));
      await onSaved();
    } catch (failure) {
      console.error('No se pudo guardar el cupo', failure);
      showToast('No pudimos guardar el cupo. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <TextField
        label="Cupo por defecto"
        hint={phrase('Lugares de cada {word}. Cada horario puede tener el suyo.', bookable)}
        value={value}
        onChangeText={setValue}
        error={error}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Button
        label="Guardar cupo"
        variant="secondary"
        loading={busy}
        disabled={value === String(initial)}
        onPress={() => void save()}
      />
    </Card>
  );
}
