import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { ConfirmModal } from '@/ui/ConfirmModal';
import { ModalHeader } from '@/ui/ModalHeader';
import { StepButton } from '@/ui/QuantityStepper';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { formatSessionStart } from '../schedule/scheduleLogic';
import { addedExpiryText, expiriesText, removalText, type CreditExpiry } from './creditExpiries';
import {
  adjustSign,
  beforeAfter,
  deltaSummary,
  newExpiryText,
  stepDelta,
  submitLabel,
  validateAdjustment,
  type AdjustSign,
} from './creditsAdjustLogic';
import { adjustCredits, loadCreditExpiries, type StudentOverview } from './teacherApi';
import {
  addCreditsMessage,
  DEFAULT_PACK_DAYS,
  describeTeacherError,
  removalConfirmation,
} from './teacherLogic';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

type PanelProps = {
  businessId: string;
  student: StudentOverview;
  onDone: () => Promise<void>;
  onCancel: () => void;
};

// The color only lives in the counter box and the main button, and always comes with sign, icon and text.
const TONE: Record<
  AdjustSign,
  { box: string; text: string; icon: 'arrow-up' | 'arrow-down' | null }
> = {
  add: { box: 'border-mint bg-mintSoft', text: 'text-mint', icon: 'arrow-up' },
  remove: { box: 'border-danger bg-dangerSoft', text: 'text-danger', icon: 'arrow-down' },
  none: { box: 'border-hairline bg-sunken', text: 'text-inkSoft', icon: null },
};

function toneColor(sign: AdjustSign, colors: ReturnType<typeof useColors>): string {
  if (sign === 'add') return colors.mint;
  return sign === 'remove' ? colors.danger : colors.inkSoft;
}

function BeforeAfter({ balance, delta }: { balance: number; delta: number }) {
  const colors = useColors();
  const { before, after } = beforeAfter(balance, delta);
  return (
    <View
      accessible
      accessibilityLabel={`${before}. ${after}.`}
      accessibilityLiveRegion="polite"
      className="flex-row flex-wrap items-center gap-2 self-stretch"
    >
      <Text className="font-heading text-title text-inkSoft">{before}</Text>
      <Ionicons name="arrow-forward" size={24} color={colors.ink} />
      <Text className="font-heading text-title text-ink">{after}</Text>
    </View>
  );
}

function SignedCounter({
  delta,
  balance,
  onChange,
}: {
  delta: number;
  balance: number;
  onChange: (next: number) => void;
}) {
  const colors = useColors();
  const sign = adjustSign(delta);
  const tone = TONE[sign];
  const sentence = deltaSummary(delta);
  const signed = delta > 0 ? `+${delta}` : delta < 0 ? `−${-delta}` : '0';
  return (
    <View className="flex-row items-center gap-3 self-stretch">
      <StepButton
        symbol="−"
        label="Menos créditos"
        disabled={stepDelta(delta, -1, balance) === delta}
        onPress={() => onChange(stepDelta(delta, -1, balance))}
      />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Créditos a sumar o quitar: ${sentence}`}
        accessibilityLiveRegion="polite"
        className={`min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-input border-2 px-3 py-2 ${tone.box}`}
      >
        {tone.icon ? <Ionicons name={tone.icon} size={22} color={toneColor(sign, colors)} /> : null}
        <Text className={`font-heading text-title ${tone.text}`}>{signed}</Text>
        <Text className={`shrink font-bodyBold text-small ${tone.text}`}>{sentence}</Text>
      </View>
      <StepButton
        symbol="+"
        label="Más créditos"
        disabled={stepDelta(delta, 1, balance) === delta}
        onPress={() => onChange(stepDelta(delta, 1, balance))}
      />
    </View>
  );
}

function SubmitButton({
  delta,
  loading,
  onPress,
}: {
  delta: number;
  loading: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const sign = adjustSign(delta);
  const tone = TONE[sign];
  const disabled = sign === 'none' || loading;
  const icon = sign === 'remove' ? 'remove-circle-outline' : 'add-circle-outline';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={submitLabel(delta)}
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-touch flex-row items-center justify-center gap-2 self-start rounded-full border-2 px-5 py-2 ${tone.box} ${
        sign === 'none' ? 'opacity-60' : ''
      }`}
    >
      <Ionicons name={icon} size={22} color={toneColor(sign, colors)} />
      <Text className={`font-bodyBold text-body ${tone.text}`}>{submitLabel(delta)}</Text>
    </Pressable>
  );
}

/** Add or remove credits for one student in one modal with a signed counter. */
export function CreditsPanel({ businessId, student, onDone, onCancel }: PanelProps) {
  const showToast = useToast();
  const { bookable } = useOwnVocabulary();
  const [delta, setDelta] = useState(0);
  const [days, setDays] = useState(String(DEFAULT_PACK_DAYS));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ delta?: string; days?: string; note?: string }>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const removing = delta < 0;
  const [expiries, setExpiries] = useState<CreditExpiry[] | null>(null);

  useEffect(() => {
    let active = true;
    loadCreditExpiries(getSupabase(), businessId, student.userId)
      .then((rows) => active && setExpiries(rows))
      .catch((error) => {
        console.error('No se pudo cargar los vencimientos', error);
        if (active) setExpiries([]);
      });
    return () => {
      active = false;
    };
  }, [businessId, student.userId]);

  let detail = '';
  if (removing) detail = removalText(expiries ?? [], -delta);
  else if (delta > 0) detail = addedExpiryText(delta, newExpiryText(days, new Date(), TIME_ZONE));

  async function run(value: { delta: number; note: string; days: number }) {
    setBusy(true);
    try {
      const confirmed = await adjustCredits(
        getSupabase(),
        businessId,
        student.userId,
        { delta: value.delta, note: value.note },
        value.days,
      );
      showToast(
        value.delta > 0
          ? addCreditsMessage(
              student.fullName,
              value.delta,
              confirmed.map((booking) => formatSessionStart(booking.startsAt)),
            )
          : `Le quitamos créditos a ${student.fullName}.`,
        'success',
      );
      await onDone();
    } catch (error) {
      console.error('No se pudo ajustar los créditos', error);
      showToast(describeTeacherError(error, bookable), 'error');
      setBusy(false);
      setConfirming(false);
    }
  }

  function submit() {
    const { value, errors: found } = validateAdjustment({ delta, days, note }, student.credits);
    setErrors(found);
    if (!value) return;
    if (value.delta < 0) setConfirming(true);
    else void run(value);
  }

  function confirmRemoval() {
    const { value } = validateAdjustment({ delta, days, note }, student.credits);
    if (value) void run(value);
  }

  return (
    <PanelModal onClose={busy ? () => undefined : onCancel}>
      <ModalHeader title={`Ajustar créditos · ${student.fullName}`} onClose={onCancel} />
      {confirming ? (
        <ConfirmModal
          title="¿Quitar créditos?"
          message={removalConfirmation(student.fullName, -delta, student.credits)}
          confirmLabel="Sí, quitar"
          dismissLabel="No, volver"
          busy={busy}
          onConfirm={confirmRemoval}
          onClose={() => setConfirming(false)}
        />
      ) : null}
      <View className="gap-1 self-stretch">
        <BeforeAfter balance={student.credits} delta={delta} />
        <Text className="font-body text-small text-inkSoft">
          {student.credits > 0 && expiries === null
            ? 'Cargando vencimientos…'
            : expiriesText(expiries ?? [])}
        </Text>
        {detail ? (
          <Text
            accessibilityLiveRegion="polite"
            className={`font-bodyBold text-small ${removing ? 'text-danger' : 'text-mint'}`}
          >
            {detail}
          </Text>
        ) : null}
      </View>
      <SignedCounter
        delta={delta}
        balance={student.credits}
        onChange={(next) => {
          setDelta(next);
          setErrors({});
        }}
      />
      {errors.delta ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-caption text-danger">
          {errors.delta}
        </Text>
      ) : null}
      {/* Both fields are always there so the modal keeps its height when crossing 0. */}
      <TextField
        label="Vencen en (días)"
        keyboardType="number-pad"
        editable={!removing}
        value={removing ? 'No aplica al quitar' : days}
        error={removing ? undefined : errors.days}
        hint={
          removing
            ? 'Se descuentan primero los que vencen antes.'
            : newExpiryText(days, new Date(), TIME_ZONE) || 'Poné los días hasta que vencen.'
        }
        onChangeText={setDays}
      />
      <TextField
        label={removing ? 'Motivo' : 'Motivo (opcional)'}
        hint={removing ? 'Obligatorio: queda registrado.' : 'Queda registrado.'}
        value={note}
        error={errors.note}
        onChangeText={setNote}
      />
      <View className="flex-row flex-wrap items-center gap-2">
        <SubmitButton delta={delta} loading={busy} onPress={submit} />
        <Button label="Cancelar" variant="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </PanelModal>
  );
}
