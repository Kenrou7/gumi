import { useState } from 'react';
import { Text } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { SectionHeader } from '@/ui/SectionHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import type { BusinessVocabulary } from './businessVocabulary';
import { useBusinessVocabulary, useInvalidateVocabulary } from './useBusinessVocabulary';
import { WordPicker } from './WordPicker';
import { saveBookableWord, saveBookerWord, type WordKind } from './vocabularyApi';
import { capitalize, sameWord, validateWord, type Word } from './vocabulary';

type Previews = readonly { template: string; count: number }[];

export const BOOKER_PREVIEWS: Previews = [
  { template: 'Tus {word}', count: 2 },
  { template: '{La/El} {word} ya puede reservar', count: 1 },
];

export const BOOKABLE_PREVIEWS: Previews = [
  { template: 'Tu {word} fue cancelad{a/o}', count: 1 },
  { template: 'Te quedan {n} {word}', count: 3 },
];

type SectionConfig = {
  title: string;
  editLabel: string;
  modalTitle: string;
  pickerLabel: string;
  previews: Previews;
  read: (vocabulary: BusinessVocabulary) => Word;
  save: (client: ReturnType<typeof getSupabase>, businessId: string, word: Word) => Promise<void>;
};

const SECTIONS: Record<WordKind, SectionConfig> = {
  booker: {
    title: 'Cómo les decís a quienes reservan',
    editLabel: 'Editar cómo les decís a quienes reservan',
    modalTitle: 'Quienes reservan',
    pickerLabel: 'Les decís',
    previews: BOOKER_PREVIEWS,
    read: (vocabulary) => vocabulary.booker,
    save: saveBookerWord,
  },
  bookable: {
    title: 'Cómo le decís a lo que reservan',
    editLabel: 'Editar cómo le decís a lo que reservan',
    modalTitle: 'Lo que se reserva',
    pickerLabel: 'Le decís',
    previews: BOOKABLE_PREVIEWS,
    read: (vocabulary) => vocabulary.bookable,
    save: saveBookableWord,
  },
};

/**
 * One word of the business, edited from a pencil: who books ("clientes", "alumnos"…) or what is
 * booked ("turnos", "sesiones"…). Both work the same way, so neither is more configurable.
 */
export function BusinessWordSection({ businessId, kind }: { businessId: string; kind: WordKind }) {
  const config = SECTIONS[kind];
  const showToast = useToast();
  const invalidate = useInvalidateVocabulary();
  const word = config.read(useBusinessVocabulary(businessId));
  const [draft, setDraft] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!draft) return;
    if (validateWord(draft) !== null) return;
    setBusy(true);
    try {
      await config.save(getSupabase(), businessId, draft);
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
        title={config.title}
        editLabel={config.editLabel}
        onEdit={() => setDraft(word)}
      />
      <Text className="font-body text-body text-ink">{capitalize(word.plural)}</Text>
      {draft ? (
        <EditModal
          title={config.modalTitle}
          busy={busy}
          dirty={!sameWord(draft, word)}
          onAccept={() => void save()}
          onCancel={() => setDraft(null)}
        >
          <WordPicker
            kind={kind}
            label={config.pickerLabel}
            value={draft}
            onChange={setDraft}
            previews={config.previews}
          />
        </EditModal>
      ) : null}
    </Card>
  );
}
