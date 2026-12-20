import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';
import { useFocusRequest } from '@/ui/useFocusRequest';

import { lastMissingIs } from '@/features/readiness/readinessLogic';
import { useReadiness, useRefreshReadiness } from '@/features/readiness/useReadiness';

import { loadPaymentInfo, savePaymentInfo } from './paymentApi';
import {
  formatWhatsapp,
  MAX_HOLDER,
  MAX_INSTRUCTIONS,
  validatePaymentDraft,
  type PaymentDraft,
  type PaymentErrors,
} from './paymentLogic';

const EMPTY: PaymentDraft = { paymentKey: '', holderName: '', whatsapp: '', instructions: '' };

type PaymentInfoSectionProps = {
  businessId: string;
  /** Arriving from "Para abrir reservas": focus the alias field once it is shown. */
  focusRequested?: boolean;
  onFocused?: () => void;
};

/** "Cómo te pagan" in Comercio: where the student sends the transfer and the receipt. */
export function PaymentInfoSection({
  businessId,
  focusRequested = false,
  onFocused = () => undefined,
}: PaymentInfoSectionProps) {
  const showToast = useToast();
  const keyRef = useFocusRequest(focusRequested, onFocused);
  const readiness = useReadiness(true);
  const refreshReadiness = useRefreshReadiness();
  const [draft, setDraft] = useState<PaymentDraft | null>(null);
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPaymentInfo(getSupabase(), businessId)
      .then((info) => {
        if (cancelled) return;
        setDraft(info ? { ...info, whatsapp: formatWhatsapp(info.whatsapp) } : EMPTY);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('No se pudieron leer los datos de cobro', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, attempt]);

  async function save() {
    if (!draft) return;
    const found = validatePaymentDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await savePaymentInfo(getSupabase(), businessId, draft);
      void refreshReadiness();
      showToast('Guardamos cómo te pagan.', 'success');
    } catch (error) {
      console.error('No se pudieron guardar los datos de cobro', error);
      showToast('No pudimos guardar los datos de cobro. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar tus datos de cobro.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
      </Card>
    );
  }
  if (!draft) return null;

  const change = (next: Partial<PaymentDraft>) => setDraft({ ...draft, ...next });

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Cómo te pagan
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Solo lo ven tus alumnos cuando van a pagar, no aparece en la página pública. Sin estos datos
        no podés ofrecer pago por transferencia.
      </Text>
      {lastMissingIs(readiness, 'payment') ? (
        <Text className="font-bodyBold text-caption text-ink">
          Sin los datos de cobro, tus alumnos no ven tus clases.
        </Text>
      ) : null}
      <TextField
        ref={keyRef}
        label="Alias o CBU/CVU"
        hint="Alias de 6 a 20 caracteres, o CBU/CVU de 22 dígitos."
        value={draft.paymentKey}
        onChangeText={(paymentKey) => change({ paymentKey })}
        error={errors.paymentKey}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={22}
      />
      <TextField
        label="Titular de la cuenta"
        hint="Para que el alumno verifique a quién le transfiere."
        value={draft.holderName}
        onChangeText={(holderName) => change({ holderName })}
        error={errors.holderName}
        maxLength={MAX_HOLDER}
      />
      <TextField
        label="Celular de WhatsApp para comprobantes"
        hint="Con código de área, por ejemplo +54 9 11 5555-1234."
        value={draft.whatsapp}
        onChangeText={(whatsapp) => change({ whatsapp })}
        error={errors.whatsapp}
        keyboardType="phone-pad"
        maxLength={25}
      />
      <TextField
        label="Instrucciones (opcional)"
        hint="Por ejemplo: poné tu nombre en el concepto."
        value={draft.instructions}
        onChangeText={(instructions) => change({ instructions })}
        error={errors.instructions}
        multiline
        maxLength={MAX_INSTRUCTIONS}
      />
      <Button label="Guardar cómo te pagan" block loading={busy} onPress={() => void save()} />
    </Card>
  );
}
