import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadPendingPayments } from '@/features/checkout/checkoutApi';
import { loadPriceOptions } from '@/features/pricing/pricingApi';
import { formatArs } from '@/features/pricing/pricingLogic';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';

import { PaymentRequestCard } from './PaymentRequestCard';
import { PendingActions } from './PendingActions';
import { loadPendingRequests, loadStudents, type PendingRequest } from './teacherApi';
import { approvalOptions, type ApprovalOption } from './teacherLogic';
import { useBusinessData } from './useAsyncData';

type RequestCardProps = {
  request: PendingRequest;
  options: ApprovalOption[];
  credits: number | null;
  onResolved: (message: string) => Promise<void>;
};

function RequestCard({ request, options, credits, onResolved }: RequestCardProps) {
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <Avatar fullName={request.fullName} path={request.avatarPath} enlargeable />
        <View className="flex-1 gap-1">
          <Text className="font-bodyBold text-body text-ink">{request.fullName}</Text>
          <Text className="font-body text-small text-inkSoft">
            {request.sessionTitle} · {formatSessionStart(request.startsAt)}
          </Text>
        </View>
      </View>
      <PendingActions
        bookingId={request.bookingId}
        fullName={request.fullName}
        options={options}
        credits={credits}
        onResolved={onResolved}
      />
    </Card>
  );
}

/** Inbox of bookings waiting for the teacher to load a pack. */
export function RequestsScreen() {
  const showToast = useToast();
  const load = useCallback(async (businessId: string) => {
    const client = getSupabase();
    const [requests, payments, prices, students] = await Promise.all([
      loadPendingRequests(client, businessId),
      loadPendingPayments(client, businessId),
      loadPriceOptions(client, businessId),
      loadStudents(client, businessId),
    ]);
    const balances = new Map(students.map((student) => [student.userId, student.credits]));
    return { requests, payments, prices, balances };
  }, []);
  const { bookable } = useOwnVocabulary();
  const { state, reload } = useBusinessData(queryKeys.requests, load);
  const invalidateBookings = useInvalidateBookings();

  async function resolved(message: string) {
    showToast(message, 'success');
    await invalidateBookings();
  }

  return (
    <Screen>
      <ScreenHeader title="Solicitudes" subtitle="Reservas que esperan tu confirmación." />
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
      {state.status === 'ready' &&
      state.data.requests.length === 0 &&
      state.data.payments.length === 0 ? (
        <EmptyState
          title="No hay solicitudes pendientes"
          body="Cuando alguien reserve y te transfiera, aparece acá para que confirmes el pago."
          flavor="mintSoft"
        />
      ) : null}
      {state.status === 'ready'
        ? state.data.payments.map((payment) => (
            <PaymentRequestCard key={payment.requestId} request={payment} onResolved={resolved} />
          ))
        : null}
      {state.status === 'ready'
        ? state.data.requests.map((request) => (
            <RequestCard
              key={request.bookingId}
              request={request}
              options={approvalOptions(state.data.prices, formatArs, bookable)}
              credits={state.data.balances.get(request.userId) ?? 0}
              onResolved={resolved}
            />
          ))
        : null}
    </Screen>
  );
}
