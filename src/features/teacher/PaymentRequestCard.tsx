import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  confirmPayment,
  paymentErrorMessage,
  rejectPayment,
  type TeacherPaymentRequest,
} from '@/features/checkout/checkoutApi';
import { describePlanLines } from '@/features/checkout/checkoutLogic';
import { formatArs } from '@/features/pricing/pricingLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

type Props = {
  request: TeacherPaymentRequest;
  /** Resolved (confirmed or rejected): show the message and reload the inbox. */
  onResolved: (message: string) => Promise<void>;
};

/** A student's transfer waiting for the teacher: confirm it (credits + bookings) or reject it. */
export function PaymentRequestCard({ request, onResolved }: Props) {
  const showToast = useToast();
  const { bookable } = useOwnVocabulary();
  const [busy, setBusy] = useState(false);
  const purchaseOnly = request.classes.length === 0;

  async function run(action: () => Promise<void>, doneMessage: string) {
    setBusy(true);
    try {
      await action();
      await onResolved(doneMessage);
    } catch (error) {
      console.error('No se pudo resolver el pago', error);
      showToast(
        paymentErrorMessage(error, 'No pudimos hacerlo. Probá de nuevo.', bookable),
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card tone="highlight">
      <View className="flex-row items-center gap-3">
        <Avatar fullName={request.fullName} path={request.avatarPath} enlargeable />
        <Text className="flex-1 font-bodyBold text-body text-ink">{request.fullName}</Text>
      </View>
      <View className="gap-1">
        <Text className="font-body text-body text-ink">
          Esperando pago: {formatArs(request.totalArs)} ·{' '}
          {describePlanLines(request.lines, bookable)}
        </Text>
        {request.classes.map((c) => (
          <Text key={`${c.title}-${c.startsAt}`} className="font-body text-small text-inkSoft">
            {c.title} · {formatSessionStart(c.startsAt)}
          </Text>
        ))}
      </View>
      <Text className="font-body text-caption text-inkSoft">
        {purchaseOnly
          ? `Es una compra de créditos, sin ${bookable.plural} reservad${bookable.gender === 'f' ? 'as' : 'os'}. Al confirmar se cargan los créditos.`
          : 'Al confirmar se cargan los créditos comprados y se confirman las reservas.'}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          label="Confirmar pago"
          accessibilityHint={`Confirma que ${request.fullName} te pagó ${formatArs(request.totalArs)}`}
          loading={busy}
          onPress={() =>
            void run(
              () => confirmPayment(getSupabase(), request.requestId),
              `Confirmamos el pago de ${request.fullName}.`,
            )
          }
        />
        <Button
          label="Rechazar pago"
          variant="ghost"
          disabled={busy}
          onPress={() =>
            void run(
              () => rejectPayment(getSupabase(), request.requestId),
              purchaseOnly
                ? `Rechazamos la compra de ${request.fullName}.`
                : `Rechazamos el pedido de ${request.fullName} y liberamos los lugares.`,
            )
          }
        />
      </View>
    </Card>
  );
}
