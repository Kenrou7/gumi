import { useState } from 'react';
import { Text } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { SectionHeader } from '@/ui/SectionHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { useBusinessVocabulary, useInvalidateVocabulary } from './useBusinessVocabulary';
import { WordPicker } from './WordPicker';
import { saveBookerWord } from './vocabularyApi';
import { capitalize, sameWord, validateWord, type Word } from './vocabulary';

export const BOOKER_PREVIEWS = [
  { template: 'Tus {word}', count: 2 },
  { template: '{La/El} {word} ya puede reservar', count: 1 },
] as const;

/** "Cómo les decís a quienes reservan": one word per business, edited from a pencil. */
export function BookerWordSection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const invalidate = useInvalidateVocabulary();
  const { booker } = useBusinessVocabulary(businessId);
  const [draft, setDraft] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!draft) return;
    if (validateWord(draft) !== null) return;
    setBusy(true);
    try {
      await saveBookerWord(getSupabase(), businessId, draft);
      await invalidate();
      setDraft(null);
      showToast('Guardamos los cambios.', 'success');
    } catch (error) {
      console.error('No se pudo guardar la palabra', error);
      showToast('No pudimos guardar los cambios. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <SectionHeader
        title="Cómo les decís a quienes reservan"
        editLabel="Editar cómo les decís a quienes reservan"
        onEdit={() => setDraft(booker)}
      />
      <Text className="font-body text-body text-ink">{capitalize(booker.plural)}</Text>
      {draft ? (
        <EditModal
          title="Quienes reservan"
          busy={busy}
          dirty={!sameWord(draft, booker)}
          onAccept={() => void save()}
          onCancel={() => setDraft(null)}
        >
          <WordPicker
            kind="booker"
            label="Les decís"
            value={draft}
            onChange={setDraft}
            previews={BOOKER_PREVIEWS}
          />
        </EditModal>
      ) : null}
    </Card>
  );
}
