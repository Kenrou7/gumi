import { useState } from 'react';
import { Text, View } from 'react-native';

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

type WordConfig = {
  readLabel: string;
  pickerLabel: string;
  previews: Previews;
  read: (vocabulary: BusinessVocabulary) => Word;
  save: (client: ReturnType<typeof getSupabase>, businessId: string, word: Word) => Promise<void>;
};

const WORDS: Record<WordKind, WordConfig> = {
  bookable: {
    readLabel: 'Lo que se reserva',
    pickerLabel: 'Le decís',
    previews: BOOKABLE_PREVIEWS,
    read: (vocabulary) => vocabulary.bookable,
    save: saveBookableWord,
  },
  booker: {
    readLabel: 'Quienes reservan',
    pickerLabel: 'Les decís',
    previews: BOOKER_PREVIEWS,
    read: (vocabulary) => vocabulary.booker,
    save: saveBookerWord,
  },
};

const KINDS = Object.keys(WORDS) as WordKind[];

/** Both words of the business in one card: what is booked and who books. One pencil, one modal. */
export function BusinessWordsSection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const invalidate = useInvalidateVocabulary();
  const vocabulary = useBusinessVocabulary(businessId);
  const [drafts, setDrafts] = useState<Record<WordKind, Word> | null>(null);
  const [busy, setBusy] = useState(false);

  const saved: Record<WordKind, Word> = {
    bookable: WORDS.bookable.read(vocabulary),
    booker: WORDS.booker.read(vocabulary),
  };
  const changed = (current: Record<WordKind, Word>) =>
    KINDS.filter((kind) => !sameWord(current[kind], saved[kind]));

  async function save() {
    if (!drafts || KINDS.some((kind) => validateWord(drafts[kind]) !== null)) return;
    setBusy(true);
    try {
      for (const kind of changed(drafts)) {
        await WORDS[kind].save(getSupabase(), businessId, drafts[kind]);
      }
      await invalidate();
      setDrafts(null);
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
        title="Cómo nombrás las cosas"
        editLabel="Editar cómo nombrás las cosas"
        onEdit={() => setDrafts(saved)}
      />
      {KINDS.map((kind) => (
        <View key={kind} className="gap-1">
          <Text className="font-body text-caption text-inkSoft">{WORDS[kind].readLabel}</Text>
          <Text className="font-body text-body text-ink">{capitalize(saved[kind].plural)}</Text>
        </View>
      ))}
      {drafts ? (
        <EditModal
          title="Cómo nombrás las cosas"
          busy={busy}
          dirty={changed(drafts).length > 0}
          onAccept={() => void save()}
          onCancel={() => setDrafts(null)}
        >
          {KINDS.map((kind) => (
            <WordPicker
              key={kind}
              kind={kind}
              label={WORDS[kind].pickerLabel}
              value={drafts[kind]}
              onChange={(word) => setDrafts({ ...drafts, [kind]: word })}
              previews={WORDS[kind].previews}
            />
          ))}
        </EditModal>
      ) : null}
    </Card>
  );
}
