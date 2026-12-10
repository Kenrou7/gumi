import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { SignOutButton } from '@/features/auth/SignOutButton';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import {
  approveRequest,
  loadPendingRequests,
  rejectRequest,
  type PendingRequest,
} from './teacherApi';
import {
  DEFAULT_PACK_DAYS,
  DEFAULT_PACK_QUANTITY,
  describeTeacherError,
  validatePack,
  type PackDraft,
} from './teacherLogic';
import { useBusinessData } from './useAsyncData';

type RequestCardProps = { request: PendingRequest; onResolved: (message: string) => Promise<void> };

/** One pending booking: approve by loading a pack (quantity + days) or reject it. */
function RequestCard({ request, onResolved }: RequestCardProps) {
  const showToast = useToast();
  const [draft, setDraft] = useState<PackDraft>({
    quantity: String(DEFAULT_PACK_QUANTITY),
    days: String(DEFAULT_PACK_DAYS),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof PackDraft, string>>>({});
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, doneMessage: string) {
    setBusy(true);
    try {
      await action();
      await onResolved(doneMessage);
    } catch (error) {
      console.error('No se pudo resolver la solicitud', error);
      showToast(describeTeacherError(error), 'error');
      setBusy(false);
    }
  }

  function approve() {
    const { value, errors: found } = validatePack(draft);
    setErrors(found);
    if (!value) return;
    void run(
      () => approveRequest(getSupabase(), request.bookingId, value),
      `Aprobamos a ${request.fullName} con ${value.quantity} ${value.quantity === 1 ? 'crédito' : 'créditos'}.`,
    );
  }

  return (
    <Card>
      <View className="gap-1">
        <Text className="font-bodyBold text-body text-ink">{request.fullName}</Text>
        <Text className="font-body text-small text-inkSoft">
          {request.sessionTitle} · {formatSessionStart(request.startsAt)}
        </Text>
      </View>
      <View className="flex-row gap-3 self-stretch">
        <View className="flex-1">
          <TextField
            label="Créditos"
            keyboardType="number-pad"
            value={draft.quantity}
            error={errors.quantity}
            onChangeText={(quantity) => setDraft({ ...draft, quantity })}
          />
        </View>
        <View className="flex-1">
          <TextField
            label="Vencen en (días)"
            keyboardType="number-pad"
            value={draft.days}
            error={errors.days}
            onChangeText={(days) => setDraft({ ...draft, days })}
          />
        </View>
      </View>
      <Text className="font-body text-caption text-inkSoft">
        Al aprobar se confirma la reserva y se descuenta 1 crédito.
      </Text>
      <View className="flex-row gap-2">
        <Button label="Aprobar" loading={busy} onPress={approve} />
        <Button
          label="Rechazar"
          variant="ghost"
          disabled={busy}
          onPress={() =>
            void run(
              () => rejectRequest(getSupabase(), request.bookingId),
              `Rechazamos la solicitud de ${request.fullName}.`,
            )
          }
        />
      </View>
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
