import { Linking, Text, View } from 'react-native';

import { formatArs } from '@/features/pricing/pricingLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import type { OpenPaymentRequest } from './checkoutApi';
import { buildReceiptMessage, describePlanLines, whatsappUrl } from './checkoutLogic';
import { copyText } from './copyText';

type Props = {
  request: OpenPaymentRequest;
  onBack: () => void;
  /** Inside the detail modal: a plain heading and a "Cerrar" button instead of the page header. */
  inModal?: boolean;
};

/** How to pay: total, alias (copy button), holder, and a WhatsApp message to send the receipt. */
export function PaymentView({ request, onBack, inModal = false }: Props) {
  const showToast = useToast();

  async function copyAlias() {
    try {
      const copied = await copyText(request.paymentKey);
      showToast(
        copied ? 'Copiamos el alias.' : 'Mantené apretado el alias para copiarlo.',
        copied ? 'success' : 'info',
      );
    } catch (error) {
      console.error('No se pudo copiar el alias', error);
      showToast('No pudimos copiar el alias. Mantenelo apretado para copiarlo.', 'error');
    }
  }

  async function sendReceipt() {
    const message = buildReceiptMessage({
      studentName: request.studentName,
      total: request.totalArs,
      lines: request.lines,
      classes: request.classes,
    });
    try {
      await Linking.openURL(whatsappUrl(request.whatsapp, message));
    } catch (error) {
      console.error('No se pudo abrir WhatsApp', error);
      showToast(
        'No pudimos abrir WhatsApp. Mandale el comprobante a tu profe por otro medio.',
        'error',
      );
    }
  }

  // A request with no classes is a credit purchase: nothing is saved, the credits arrive on confirmation.
  const purchaseOnly = request.classes.length === 0;

  const subtitle = purchaseOnly
    ? 'Tus créditos se suman cuando tu profe confirme el pago.'
    : 'Tus lugares están guardados hasta que tu profe confirme el pago.';

  return (
    <>
      {inModal ? (
        <>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            Pagá por transferencia
          </Text>
          <Text className="font-body text-caption text-inkSoft">{subtitle}</Text>
        </>
      ) : (
        <ScreenHeader title="Pagá por transferencia" subtitle={subtitle} />
      )}
      <Card tone="highlight">
        <Text className="font-body text-caption text-inkSoft">Total a transferir</Text>
        <Text
          accessibilityLabel={`Total a transferir: ${formatArs(request.totalArs)}`}
          className="font-heading text-headline text-ink"
        >
          {formatArs(request.totalArs)}
        </Text>
        <Text className="font-body text-caption text-inkSoft">
          {describePlanLines(request.lines)}
        </Text>
      </Card>
      <Card>
        <View className="gap-1">
          <Text className="font-body text-caption text-inkSoft">Alias / CBU</Text>
          <Text selectable className="font-bodyBold text-lead text-ink">
            {request.paymentKey}
          </Text>
        </View>
        <View className="gap-1">
          <Text className="font-body text-caption text-inkSoft">Titular</Text>
          <Text selectable className="font-body text-body text-ink">
            {request.holderName}
          </Text>
        </View>
        {request.instructions !== '' ? (
          <Text className="font-body text-body text-ink">{request.instructions}</Text>
        ) : null}
        <Button label="Copiar alias" variant="secondary" onPress={() => void copyAlias()} />
      </Card>
      {purchaseOnly ? null : (
        <Card>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Clases reservadas
          </Text>
          {request.classes.map((c) => (
            <Text key={`${c.title}-${c.startsAt}`} className="font-body text-body text-ink">
              {c.title} · {formatSessionStart(c.startsAt)}
            </Text>
          ))}
        </Card>
      )}
      <Button label="Mandar comprobante por WhatsApp" onPress={() => void sendReceipt()} />
      <Button
        label={inModal ? 'Cerrar' : purchaseOnly ? 'Volver' : 'Volver a las clases'}
        variant="ghost"
        onPress={onBack}
      />
    </>
  );
}
