import { useState } from 'react';
import { Text, View } from 'react-native';

import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadSessionHistory, type SessionHistoryEntry } from './teacherApi';

function summary(entry: SessionHistoryEntry, word: Word): string {
  if (entry.cancelled) return phrase('{Word} cancelad{a/o}', word);
  return `${entry.booked} reservas · ${entry.attended} presentes · ${entry.noShow} ausentes`;
}

/** Folded list of past classes; loads only when the teacher opens it. */
export function SessionHistory({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const { bookable } = useBusinessVocabulary(businessId);
  const [entries, setEntries] = useState<SessionHistoryEntry[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    setBusy(true);
    try {
      setEntries(await loadSessionHistory(getSupabase(), businessId));
    } catch (error) {
      console.error('No se pudo cargar el historial', error);
      showToast('No pudimos cargar el historial.', 'error');
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-3 self-stretch">
      <Button
        label={open ? 'Ocultar historial' : `Ver historial de ${bookable.plural}`}
        variant="secondary"
        loading={busy}
        onPress={() => void toggle()}
      />
      {open && entries ? (
        <Card>
          {entries.length === 0 ? (
            <Text className="font-body text-body text-inkSoft">{`Todavía no hubo ${bookable.plural}.`}</Text>
          ) : (
            entries.map((entry) => (
              <View key={entry.sessionId} className="gap-1 border-b border-hairline pb-3">
                <Text className="font-bodyStrong text-body text-ink">
                  {formatSessionStart(entry.startsAt)} · {entry.title}
                </Text>
                <Text className="font-body text-caption text-inkSoft">
                  {summary(entry, bookable)}
                </Text>
              </View>
            ))
          )}
        </Card>
      ) : null}
    </View>
  );
}
