import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { ReadValue } from '@/ui/ReadValue';
import { SectionHeader } from '@/ui/SectionHeader';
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
  /** Arriving from "Para abrir reservas": open the editor and focus the alias field. */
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
  const { booker, bookable } = useBusinessVocabulary(businessId);
  const keyRef = useFocusRequest(focusRequested, onFocused);
  const readiness = useReadiness(true);
  const refreshReadiness = useRefreshReadiness();
  const [saved, setSaved] = useState<PaymentDraft | null>(null);
  const [draft, setDraft] = useState<PaymentDraft>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPaymentInfo(getSupabase(), businessId)
      .then((info) => {
        if (cancelled) return;
        setSaved(info ? { ...info, whatsapp: formatWhatsapp(info.whatsapp) } : EMPTY);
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

  // The alias field only exists inside the modal, so the request opens it first.
  const [requestOpened, setRequestOpened] = useState(false);
  if (focusRequested && saved && !requestOpened) {
    setRequestOpened(true);
    setDraft(saved);
    setErrors({});
    setEditing(true);
  } else if (!focusRequested && requestOpened) {
    setRequestOpened(false);
  }

  function openEditor() {
    setDraft(saved ?? EMPTY);
    setErrors({});
    setEditing(true);
  }

  async function save() {
    const found = validatePaymentDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await savePaymentInfo(getSupabase(), businessId, draft);
      setSaved(draft);
      setEditing(false);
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
  if (!saved) return null;

  const change = (next: Partial<PaymentDraft>) => setDraft({ ...draft, ...next });
  const dirty = (Object.keys(draft) as (keyof PaymentDraft)[]).some((k) => draft[k] !== saved[k]);

  return (
    <Card>
      <SectionHeader title="Cómo te pagan" editLabel="Editar cómo te pagan" onEdit={openEditor} />
      <Text className="font-body text-caption text-inkSoft">
        {phrase(
          'Solo lo ven tus {word} cuando van a pagar, no aparece en la página pública.',
          booker,
          2,
        )}{' '}
        Sin estos datos no podés ofrecer pago por transferencia.
      </Text>
      {lastMissingIs(readiness, 'payment') ? (
        <Text className="font-bodyBold text-caption text-ink">
          {`Sin los datos de cobro, tus ${booker.plural} no ven tus ${bookable.plural}.`}
        </Text>
      ) : null}
      <ReadValue label="Alias o CBU/CVU" value={saved.paymentKey} />
      <ReadValue label="Titular de la cuenta" value={saved.holderName} />
      <ReadValue label="Celular de WhatsApp para comprobantes" value={saved.whatsapp} />
      <ReadValue label="Instrucciones" value={saved.instructions} placeholder="Sin instrucciones" />
      {editing ? (
        <EditModal
          title="Cómo te pagan"
          busy={busy}
          dirty={dirty}
          onAccept={() => void save()}
          onCancel={() => setEditing(false)}
        >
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
            hint={phrase('Para que {el/la} {word} verifique a quién le transfiere.', booker)}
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
        </EditModal>
      ) : null}
    </Card>
  );
}
