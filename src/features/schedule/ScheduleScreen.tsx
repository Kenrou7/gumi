import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { loadMyBusiness } from '@/features/business/businessApi';
import { SessionHistory } from '@/features/teacher/SessionHistory';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import {
  ensureSessions,
  loadDefaultCapacity,
  loadMyInstructorId,
  loadSlots,
  loadUpcomingSessions,
  type UpcomingSession,
} from './scheduleApi';
import { DefaultCapacityCard } from './DefaultCapacityCard';
import { SessionRow } from './SessionRow';
import { SlotForm } from './SlotForm';
import { SlotRow } from './SlotRow';
import { groupByWeekday, type Slot } from './scheduleLogic';

/** Classes that started up to this long ago stay listed (to mark attendance). */
const RECENT_LOOKBACK_HOURS = 12;

type Loaded = {
  businessId: string;
  instructorId: string;
  defaultCapacity: number;
  slots: Slot[];
  sessions: UpcomingSession[];
};

async function loadAll(userId: string): Promise<Loaded | null> {
  const client = getSupabase();
  const business = await loadMyBusiness(client, userId);
  if (!business) return null;
  // Extend the horizon first so the list below already includes the newest weeks.
  await ensureSessions(client, business.id);
  const [instructorId, defaultCapacity, slots, sessions] = await Promise.all([
    loadMyInstructorId(client, business.id, userId),
    loadDefaultCapacity(client, business.id),
    loadSlots(client, business.id),
    loadUpcomingSessions(client, business.id, new Date(), RECENT_LOOKBACK_HOURS),
  ]);
  return { businessId: business.id, instructorId, defaultCapacity, slots, sessions };
}

/** Teacher's agenda: weekly grid editor + the generated upcoming classes. */
export function ScheduleScreen() {
  const userId = useUserId();
  const showToast = useToast();
  const [data, setData] = useState<Loaded | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'no-business' | 'failed'>('loading');
  const [editing, setEditing] = useState<Slot | 'new' | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const loaded = await loadAll(userId);
      setData(loaded);
      setState(loaded ? 'ready' : 'no-business');
    } catch (error) {
      console.error('No se pudo cargar la agenda', error);
      setState('failed');
    }
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void reload();
  }, [reload]);

  async function afterChange(message: string) {
    setEditing(null);
    showToast(message, 'success');
    await reload();
  }

  if (state === 'failed') {
    return (
      <Screen>
        <ScreenHeader title="Agenda" subtitle="Tus horarios y clases." action={<SignOutButton />} />
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tu agenda.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
        </Card>
      </Screen>
    );
  }

  const groups = data ? groupByWeekday(data.slots) : [];

  return (
    <Screen>
      <ScreenHeader title="Agenda" subtitle="Tus horarios y clases." action={<SignOutButton />} />
      {state === 'no-business' ? (
        <EmptyState
          title="Todavía no tenés comercio"
          body="Creá tu comercio para cargar horarios."
        />
      ) : null}
      {data ? (
        <>
          <DefaultCapacityCard
            businessId={data.businessId}
            initial={data.defaultCapacity}
            onSaved={() => afterChange('Guardamos el cupo.')}
          />

          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            Horarios de la semana
          </Text>
          {groups.length === 0 && editing === null ? (
            <EmptyState
              title="Todavía no cargaste horarios"
              body="Agregá el primero y tus alumnos van a poder reservar."
              action={{ label: 'Agregar horario', onPress: () => setEditing('new') }}
            />
          ) : null}
          {groups.map(({ weekday, slots }) => (
            <Card key={weekday.value}>
              <Text accessibilityRole="header" className="font-bodyBold text-body text-raspberry">
                {weekday.label}
              </Text>
              {slots.map((slot) =>
                editing !== null && editing !== 'new' && editing.id === slot.id ? (
                  <SlotForm
                    key={slot.id}
                    businessId={data.businessId}
                    instructorId={data.instructorId}
                    slot={slot}
                    defaultCapacity={data.defaultCapacity}
                    onDone={() => afterChange('Guardamos el horario.')}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <SlotRow
                    key={slot.id}
                    slot={slot}
                    defaultCapacity={data.defaultCapacity}
                    onEdit={() => setEditing(slot)}
                    onDeleted={() => afterChange('Borramos el horario.')}
                  />
                ),
              )}
            </Card>
          ))}
          {editing === 'new' ? (
            <Card tone="highlight">
              <SlotForm
                businessId={data.businessId}
                instructorId={data.instructorId}
                slot={null}
                defaultCapacity={data.defaultCapacity}
                onDone={() => afterChange('Agregamos el horario.')}
                onCancel={() => setEditing(null)}
              />
            </Card>
          ) : groups.length > 0 ? (
            <Button
              label="Agregar horario"
              variant="secondary"
              block
              onPress={() => setEditing('new')}
            />
          ) : null}

          {data.sessions.length > 0 ? (
            <View className="gap-3 self-stretch">
              <Text accessibilityRole="header" className="font-heading text-title text-ink">
                Próximas clases
              </Text>
              <Card>
                {data.sessions.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    businessId={data.businessId}
                    onCancelled={(bookings) =>
                      afterChange(
                        bookings > 0
                          ? `Cancelamos la clase y ${bookings} ${bookings === 1 ? 'reserva' : 'reservas'}.`
                          : 'Cancelamos la clase.',
                      )
                    }
                  />
                ))}
              </Card>
            </View>
          ) : null}

          <SessionHistory businessId={data.businessId} />
        </>
      ) : null}
    </Screen>
  );
}
