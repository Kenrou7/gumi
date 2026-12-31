import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { ModalHeader } from '@/ui/ModalHeader';

import { loadSessionHistory, type SessionHistoryEntry } from './teacherApi';

function summary(entry: SessionHistoryEntry, word: Word): string {
  if (entry.cancelled) return phrase('{Word} cancelad{a/o}', word);
  return `${entry.booked} reservas · ${entry.attended} presentes · ${entry.noShow} ausentes`;
}

/** Past classes in a modal; loads only when the teacher opens it. */
export function SessionHistory({
  businessId,
  onClose,
}: {
  businessId: string;
  onClose: () => void;
}) {
  const { bookable } = useBusinessVocabulary(businessId);
  const query = useQuery({
    queryKey: ['session-history', businessId],
    gcTime: 0,
    queryFn: () => loadSessionHistory(getSupabase(), businessId),
  });
  if (query.isError) console.error('No se pudo cargar el historial', query.error);
  const entries = query.data;

  return (
    <PanelModal onClose={onClose}>
      <ModalHeader title={`Historial de ${bookable.plural}`} onClose={onClose} />
      {query.isError ? (
        <Text className="font-body text-body text-ink">No pudimos cargar el historial.</Text>
      ) : null}
      {query.isPending ? <Text className="font-body text-body text-inkSoft">Cargando…</Text> : null}
      {entries?.length === 0 ? (
        <Text className="font-body text-body text-inkSoft">{`Todavía no hubo ${bookable.plural}.`}</Text>
      ) : null}
      {entries?.map((entry) => (
        <View key={entry.sessionId} className="gap-1 border-b border-hairline pb-3">
          <Text className="font-bodyStrong text-body text-ink">
            {formatSessionStart(entry.startsAt)} · {entry.title}
          </Text>
          <Text className="font-body text-caption text-inkSoft">{summary(entry, bookable)}</Text>
        </View>
      ))}
    </PanelModal>
  );
}
