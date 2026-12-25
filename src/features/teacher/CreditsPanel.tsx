import { useState } from 'react';
import { Text, View } from 'react-native';

import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { QuantityStepper } from '@/ui/QuantityStepper';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { type PriceOption } from '../pricing/pricingApi';
import { formatArs } from '../pricing/pricingLogic';
import { formatSessionStart } from '../schedule/scheduleLogic';
import { adjustCredits, type ConfirmedBooking, type StudentOverview } from './teacherApi';
import {
  addCreditsMessage,
  creditsLabel,
  DEFAULT_PACK_DAYS,
  describeTeacherError,
  MAX_ADJUST_CREDITS,
  removalConfirmation,
  validateAddCredits,
  validateRemoveCredits,
} from './teacherLogic';

export type CreditsMode = 'add' | 'remove';

type PanelProps = {
  businessId: string;
  student: StudentOverview;
  /** Active prices of the shop: shortcuts that fill quantity and expiry. */
  options: PriceOption[];
  onDone: () => Promise<void>;
  onCancel: () => void;
};

function optionLabel(option: PriceOption): string {
  return `${option.name} ·${formatArs(option.priceArs)}`;
}

/** Runs the adjustment and reports back; keeps the busy flag in one place for both panels. */
function useAdjustment(
  businessId: string,
  student: StudentOverview,
  onDone: () => Promise<void>,
  doneMessage: (confirmed: ConfirmedBooking[]) => string,
) {
  const showToast = useToast();
  const { bookable } = useOwnVocabulary();
  const [busy, setBusy] = useState(false);

  async function run(delta: number, note: string, days: number) {
    setBusy(true);
    try {
      const confirmed = await adjustCredits(
        getSupabase(),
        businessId,
        student.userId,
        { delta, note },
        days,
      );
      showToast(doneMessage(confirmed), 'success');
      await onDone();
    } catch (error) {
      console.error('No se pudo ajustar los créditos', error);
      showToast(describeTeacherError(error, bookable), 'error');
      setBusy(false);
    }
  }
  return { busy, run };
}

function AddCreditsForm({ businessId, student, options, onDone, onCancel }: PanelProps) {
  const [quantity, setQuantity] = useState(1);
  const [days, setDays] = useState(String(DEFAULT_PACK_DAYS));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | undefined>();
  const { busy, run } = useAdjustment(businessId, student, onDone, (confirmed) =>
    addCreditsMessage(
      student.fullName,
      quantity,
      confirmed.map((booking) => formatSessionStart(booking.startsAt)),
    ),
  );

  function pick(option: PriceOption) {
    setQuantity(option.quantity);
    setDays(String(option.validityDays ?? DEFAULT_PACK_DAYS));
    setError(undefined);
  }

  function save() {
    const { value, errors } = validateAddCredits({ quantity, days, note });
    setError(errors.days);
    if (value) void run(value.adjustment.delta, value.adjustment.note, value.days);
  }

  return (
    <View className="gap-3 self-stretch">
      {options.length > 0 ? (
        <View className="gap-2 self-stretch">
          <Text className="font-bodyStrong text-small text-ink">Elegí un pack</Text>
          {options.map((option) => (
            <Button
              key={option.id}
              label={optionLabel(option)}
              variant="secondary"
              disabled={busy}
              onPress={() => pick(option)}
            />
          ))}
        </View>
      ) : null}
      <QuantityStepper
        label="Cantidad de créditos"
        value={quantity}
        max={MAX_ADJUST_CREDITS}
        onChange={setQuantity}
      />
      <TextField
        label="Vencen en (días)"
        keyboardType="number-pad"
        value={days}
        error={error}
        onChangeText={setDays}
      />
      <TextField label="Motivo (opcional)" value={note} onChangeText={setNote} />
      <View className="flex-row gap-2">
        <Button label="Sumar créditos" loading={busy} onPress={save} />
        <Button label="Volver" variant="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

function RemoveCreditsForm({ businessId, student, onDone, onCancel }: PanelProps) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ quantity?: string; note?: string }>({});
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useAdjustment(
    businessId,
    student,
    onDone,
    () => `Le quitamos créditos a ${student.fullName}.`,
  );

  function askConfirmation() {
    const { errors: found } = validateRemoveCredits({ quantity, note }, student.credits);
    setErrors(found);
    setConfirming(Object.keys(found).length === 0);
  }

  function confirm() {
    const { value } = validateRemoveCredits({ quantity, note }, student.credits);
    if (value) void run(value.delta, value.note, DEFAULT_PACK_DAYS);
  }

  if (confirming) {
    return (
      <View className="gap-3 self-stretch" accessibilityRole="alert">
        <Text className="font-bodyBold text-body text-ink">
          {removalConfirmation(student.fullName, quantity, student.credits)}
        </Text>
        <View className="flex-row gap-2">
          <Button label="Sí, quitar" loading={busy} onPress={confirm} />
          <Button
            label="No, volver"
            variant="ghost"
            disabled={busy}
            onPress={() => setConfirming(false)}
          />
        </View>
      </View>
    );
  }

  if (student.credits <= 0) {
    return (
      <View className="gap-3 self-stretch">
        <Text className="font-body text-body text-ink">
          {student.fullName} no tiene créditos para quitar.
        </Text>
        <Button label="Volver" variant="ghost" onPress={onCancel} />
      </View>
    );
  }

  return (
    <View className="gap-3 self-stretch">
      <Text className="font-body text-small text-inkSoft">
        Saldo actual: {creditsLabel(student.credits)}
      </Text>
      <QuantityStepper
        label="Cantidad de créditos"
        value={quantity}
        max={student.credits}
        onChange={(next) => {
          setQuantity(next);
          setErrors({ ...errors, quantity: undefined });
        }}
      />
      {errors.quantity ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-caption text-danger">
          {errors.quantity}
        </Text>
      ) : null}
      <TextField
        label="Motivo"
        hint="Obligatorio: queda registrado."
        value={note}
        error={errors.note}
        onChangeText={setNote}
      />
      <View className="flex-row gap-2">
        <Button label="Quitar créditos" variant="secondary" onPress={askConfirmation} />
        <Button label="Volver" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}

/** Add or remove credits for one student, each with its own rules. */
export function CreditsPanel({ mode, ...props }: PanelProps & { mode: CreditsMode }) {
  return mode === 'add' ? <AddCreditsForm {...props} /> : <RemoveCreditsForm {...props} />;
}
