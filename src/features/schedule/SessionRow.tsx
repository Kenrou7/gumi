import { useState } from 'react';
import { Text, View } from 'react-native';

import { RosterPanel } from '@/features/teacher/RosterPanel';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { useToast } from '@/ui/toast/ToastProvider';

import { cancelSession, type UpcomingSession } from './scheduleApi';
import { formatSessionStart } from './scheduleLogic';

type Props = {
  session: UpcomingSession;
  businessId: string;
  onCancelled: (bookings: number) => Promise<void>;
};

/**
 * One generated class. Cancelling it (holiday) refunds the credits of the people booked;
 * "Quién viene" shows the roster, attendance and over-capacity sign-ups.
 */
export function SessionRow({ session, businessId, onCancelled }: Props) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const cancelled = session.status === 'cancelled';
  // Fixed when the row mounts; the agenda reloads after every change anyway.
  const [now] = useState(() => Date.now());
  const started = new Date(session.startsAt).getTime() <= now;
  const open = !cancelled && new Date(session.endsAt).getTime() > now;

  async function cancel() {
    setBusy(true);
    try {
      const bookings = await cancelSession(getSupabase(), session.id);
      await onCancelled(bookings);
    } catch (error) {
      console.error('No se pudo cancelar la clase', error);
      showToast('No pudimos cancelar la clase. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <View className="gap-2 self-stretch border-b border-hairline pb-3">
      <Text
        className={`font-bodyStrong text-body ${cancelled ? 'text-inkSoft line-through' : 'text-ink'}`}
      >
        {formatSessionStart(session.startsAt)} · {session.title}
      </Text>
      {cancelled ? (
        <Text className="font-body text-caption text-inkSoft">Clase cancelada</Text>
      ) : (
        <>
          {started ? (
            <Text className="font-body text-caption text-inkSoft">Ya empezó</Text>
          ) : confirming ? (
            <View className="gap-2">
              <Text className="font-body text-caption text-inkSoft">
                Se cancelan las reservas y se devuelven los créditos.
              </Text>
              <View className="flex-row gap-2">
                <Button label="Cancelar clase" loading={busy} onPress={() => void cancel()} />
                <Button label="Volver" variant="ghost" onPress={() => setConfirming(false)} />
              </View>
            </View>
          ) : (
            <View className="flex-row">
              <Button
                label="Cancelar esta clase"
                variant="ghost"
                onPress={() => setConfirming(true)}
              />
            </View>
          )}
          <View className="flex-row">
            <Button
              label={showRoster ? 'Ocultar lista' : 'Quién viene'}
              variant="secondary"
              onPress={() => setShowRoster(!showRoster)}
            />
          </View>
          {showRoster ? (
            <RosterPanel
              sessionId={session.id}
              businessId={businessId}
              started={started}
              open={open}
            />
          ) : null}
        </>
      )}
    </View>
  );
}
