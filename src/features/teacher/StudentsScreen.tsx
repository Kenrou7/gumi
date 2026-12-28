import { useCallback, useState } from 'react';
import { Text } from 'react-native';

import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { getSupabase } from '@/lib/supabase/client';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { capitalize } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { StudentRow } from './StudentRow';
import { loadStudents } from './teacherApi';
import { useBusinessData } from './useAsyncData';

/** Rows drawn at first and per "Ver más": keeps businesses with hundreds of students light. */
export const STUDENTS_PAGE_SIZE = 50;

/** Students with their remaining credits and expiry; add or remove credits by hand. */
export function StudentsScreen() {
  const [adjusting, setAdjusting] = useState<string | null>(null);
  const [contactOf, setContactOf] = useState<string | null>(null);
  const [visible, setVisible] = useState(STUDENTS_PAGE_SIZE);
  const load = useCallback((businessId: string) => loadStudents(getSupabase(), businessId), []);
  const { state, reload } = useBusinessData(queryKeys.students, load);
  const invalidateBookings = useInvalidateBookings();
  const businessId = state.status === 'ready' ? state.businessId : null;
  const { booker } = useBusinessVocabulary(businessId);

  // Stable callbacks, so the memoized rows do not re-render when only one of them changes.
  const toggleContact = useCallback(
    (userId: string) => setContactOf((open) => (open === userId ? null : userId)),
    [],
  );
  const closeAdjust = useCallback(() => setAdjusting(null), []);
  const finishAdjust = useCallback(async () => {
    setAdjusting(null);
    await invalidateBookings();
  }, [invalidateBookings]);

  return (
    <Screen>
      <ScreenHeader title={capitalize(booker.plural)} subtitle="Créditos y vencimientos." />
      {state.status === 'failed' ? (
        <Card>
          <Text className="font-body text-body text-ink">
            No pudimos cargar tus {booker.plural}.
          </Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
        </Card>
      ) : null}
      {state.status === 'no-business' ? (
        <EmptyState
          title="Todavía no tenés comercio"
          body={`Creá tu comercio para sumar ${booker.plural}.`}
        />
      ) : null}
      {state.status === 'ready' && state.data.length === 0 ? (
        <EmptyState
          title={`Todavía no tenés ${booker.plural}`}
          body="Compartí el link de tu comercio para que se sumen."
          flavor="mintSoft"
        />
      ) : null}
      {state.status === 'ready'
        ? state.data
            .slice(0, visible)
            .map((student) => (
              <StudentRow
                key={student.userId}
                businessId={state.businessId}
                student={student}
                contactOpen={contactOf === student.userId}
                adjusting={adjusting === student.userId}
                onToggleContact={toggleContact}
                onAdjust={setAdjusting}
                onCloseAdjust={closeAdjust}
                onAdjustDone={finishAdjust}
              />
            ))
        : null}
      {state.status === 'ready' && state.data.length > visible ? (
        <Button
          label={`Ver más (${state.data.length - visible})`}
          variant="secondary"
          onPress={() => setVisible(visible + STUDENTS_PAGE_SIZE)}
        />
      ) : null}
    </Screen>
  );
}
