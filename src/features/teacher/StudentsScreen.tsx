import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { getSupabase } from '@/lib/supabase/client';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { capitalize } from '@/features/vocabulary/vocabulary';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { loadPriceOptions, type PriceOption } from '../pricing/pricingApi';
import { StudentContactPanel } from './StudentContactPanel';
import { CreditsPanel, type CreditsMode } from './CreditsPanel';
import { loadStudents, type StudentOverview } from './teacherApi';
import { creditsLabel } from './teacherLogic';
import { useBusinessData } from './useAsyncData';

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: 'numeric',
  month: 'short',
});

function expiryText(student: StudentOverview): string {
  if (student.credits <= 0 || !student.nextExpiry) return 'Sin créditos vigentes';
  return `Vence el ${dateFormat.format(new Date(student.nextExpiry)).replace(/\./g, '')}`;
}

/** Students with their remaining credits and expiry; add or remove credits by hand. */
export function StudentsScreen() {
  const [adjusting, setAdjusting] = useState<{ userId: string; mode: CreditsMode } | null>(null);
  const [contactOf, setContactOf] = useState<string | null>(null);
  const [options, setOptions] = useState<PriceOption[]>([]);
  const load = useCallback((businessId: string) => loadStudents(getSupabase(), businessId), []);
  const { state, reload } = useBusinessData(queryKeys.students, load);
  const invalidateBookings = useInvalidateBookings();
  const businessId = state.status === 'ready' ? state.businessId : null;
  const { booker } = useBusinessVocabulary(businessId);

  // The shop's packs are only shortcuts: without them the teacher still sets the quantity.
  useEffect(() => {
    if (!businessId) return;
    loadPriceOptions(getSupabase(), businessId)
      .then((all) => setOptions(all.filter((option) => option.active)))
      .catch((error) => console.error('No se pudieron leer los precios', error));
  }, [businessId]);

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
        ? state.data.map((student) => (
            <Card key={student.userId}>
              <View className="flex-row items-center justify-between gap-3 self-stretch">
                <Avatar fullName={student.fullName} path={student.avatarPath} enlargeable />
                <View className="flex-1 gap-1">
                  <Text className="font-bodyBold text-body text-ink">{student.fullName}</Text>
                  <Text className="font-body text-small text-inkSoft">{expiryText(student)}</Text>
                </View>
                <Text className="font-heading text-title text-raspberry">
                  {creditsLabel(student.credits)}
                </Text>
                {adjusting?.userId === student.userId ? null : (
                  <View className="flex-row items-center">
                    <IconButton
                      icon="call-outline"
                      label={contactOf === student.userId ? 'Ocultar contacto' : 'Ver contacto'}
                      onPress={() =>
                        setContactOf(contactOf === student.userId ? null : student.userId)
                      }
                    />
                    <IconButton
                      icon="add-circle-outline"
                      label="Sumar créditos"
                      onPress={() => setAdjusting({ userId: student.userId, mode: 'add' })}
                    />
                    <IconButton
                      icon="remove-circle-outline"
                      label="Quitar créditos"
                      onPress={() => setAdjusting({ userId: student.userId, mode: 'remove' })}
                    />
                  </View>
                )}
              </View>
              {contactOf === student.userId ? (
                <StudentContactPanel businessId={state.businessId} userId={student.userId} />
              ) : null}
              {adjusting?.userId === student.userId ? (
                <CreditsPanel
                  mode={adjusting.mode}
                  businessId={state.businessId}
                  student={student}
                  options={options}
                  onCancel={() => setAdjusting(null)}
                  onDone={async () => {
                    setAdjusting(null);
                    await invalidateBookings();
                  }}
                />
              ) : null}
            </Card>
          ))
        : null}
    </Screen>
  );
}
