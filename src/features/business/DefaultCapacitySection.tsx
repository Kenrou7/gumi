import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadDefaultCapacity, saveDefaultCapacity } from '@/features/schedule/scheduleApi';
import { validateDefaultCapacity } from '@/features/schedule/scheduleLogic';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { ReadValue } from '@/ui/ReadValue';
import { SectionHeader } from '@/ui/SectionHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

/** One capacity for every slot of the business; each schedule slot can override it. */
export function DefaultCapacitySection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const { bookable } = useBusinessVocabulary(businessId);
  const [saved, setSaved] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadDefaultCapacity(getSupabase(), businessId)
      .then((capacity) => {
        if (!cancelled) setSaved(capacity);
      })
      .catch((failure: unknown) => console.error('No se pudo leer el cupo', failure));
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  async function save() {
    if (draft === null) return;
    const found = validateDefaultCapacity(draft);
    setError(found);
    if (found) return;
    setBusy(true);
    try {
      await saveDefaultCapacity(getSupabase(), businessId, Number(draft));
      setSaved(Number(draft));
      // The Agenda stays mounted: its new-slot form must start from the new capacity.
      await queryClient.invalidateQueries({ queryKey: queryKeys.scheduleBase(userId ?? '') });
      setDraft(null);
      showToast('Guardamos el cupo.', 'success');
    } catch (failure) {
      console.error('No se pudo guardar el cupo', failure);
      showToast('No pudimos guardar el cupo. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Cupo por defecto"
        editLabel="Editar el cupo por defecto"
        onEdit={() => {
          setError(undefined);
          setDraft(String(saved ?? ''));
        }}
      />
      <ReadValue
        label={phrase('Lugares de cada {word}', bookable)}
        value={saved === null ? '' : String(saved)}
      />
      {draft !== null ? (
        <EditModal
          title="Cupo por defecto"
          busy={busy}
          dirty={draft !== String(saved)}
          onAccept={() => void save()}
          onCancel={() => setDraft(null)}
        >
          <TextField
            label="Cupo por defecto"
            hint={phrase('Lugares de cada {word}. Cada horario puede tener el suyo.', bookable)}
            value={draft}
            onChangeText={setDraft}
            error={error}
            keyboardType="number-pad"
            maxLength={3}
          />
        </EditModal>
      ) : null}
    </Card>
  );
}
