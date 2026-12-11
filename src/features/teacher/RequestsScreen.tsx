import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { SignOutButton } from '@/features/auth/SignOutButton';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { PendingActions } from './PendingActions';
import { loadPendingRequests, type PendingRequest } from './teacherApi';
import { useBusinessData } from './useAsyncData';

type RequestCardProps = { request: PendingRequest; onResolved: (message: string) => Promise<void> };

function RequestCard({ request, onResolved }: RequestCardProps) {
  return (
    <Card>
      <View className="gap-1">
        <Text className="font-bodyBold text-body text-ink">{request.fullName}</Text>
        <Text className="font-body text-small text-inkSoft">
          {request.sessionTitle} · {formatSessionStart(request.startsAt)}
        </Text>
      </View>
      <PendingActions
        bookingId={request.bookingId}
        fullName={request.fullName}
        onResolved={onResolved}
      />
    </Card>
  );
}

/** Inbox of bookings waiting for the teacher to load a pack. */
export function RequestsScreen() {
  const showToast = useToast();
  const load = useCallback(
    (businessId: string) => loadPendingRequests(getSupabase(), businessId),
    [],
  );
  const { state, reload } = useBusinessData(load);

  async function resolved(message: string) {
    showToast(message, 'success');
    await reload();
  }

  return (
    <Screen>
      <ScreenHeader
        title="Solicitudes"
        subtitle="Alumnos que reservaron sin créditos."
        action={<SignOutButton />}
      />
      {state.status === 'failed' ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar las solicitudes.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
        </Card>
      ) : null}
      {state.status === 'no-business' ? (
        <EmptyState
          title="Todavía no tenés comercio"
          body="Creá tu comercio para recibir solicitudes."
        />
      ) : null}
      {state.status === 'ready' && state.data.length === 0 ? (
        <EmptyState
          title="No hay solicitudes pendientes"
          body="Cuando alguien sin créditos reserve, aparece acá para que le cargues un pack."
          flavor="mintSoft"
        />
      ) : null}
      {state.status === 'ready'
        ? state.data.map((request) => (
            <RequestCard key={request.bookingId} request={request} onResolved={resolved} />
          ))
        : null}
    </Screen>
  );
}
