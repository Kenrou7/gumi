import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { approveRequest, rejectRequest, validateRequest } from './teacherApi';
import {
  approvalSummary,
  balanceLabel,
  creditsLabel,
  defaultApproval,
  describeTeacherError,
  validatePack,
  type ApprovalOption,
  type PackDraft,
} from './teacherLogic';

type Props = {
  bookingId: string;
  fullName: string;
  /** The shop's active prices as choices; empty when it has none. */
  options: ApprovalOption[];
  /** The student's current balance, read-only; null while unknown. */
  credits: number | null;
  /** Resolved (approved or rejected): show the message and reload whatever lists it. */
  onResolved: (message: string) => Promise<void>;
};

type ChoiceProps = { option: ApprovalOption; selected: boolean; onPress: () => void };

/** One price to load, single-select: a radio mark plus text, never color alone. */
function PriceChoice({ option, selected, onPress }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={`min-h-touch flex-row items-center gap-3 rounded-card border-2 px-4 py-2 ${
        selected ? 'border-raspberry bg-raspberrySoft' : 'border-hairline bg-surface'
      }`}
    >
      <Text className="font-bodyBold text-lead text-raspberry">{selected ? '●' : '○'}</Text>
      <Text className="flex-1 font-bodyBold text-body text-ink">{option.label}</Text>
    </Pressable>
  );
}

/**
 * Approve a pending booking by loading one of the shop's prices (the first, the single class,
 * by default) or a custom quantity + days behind "Editar"; or reject it.
 */
export function PendingActions({ bookingId, fullName, options, credits, onResolved }: Props) {
  const showToast = useToast();
  const { bookable } = useOwnVocabulary();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const selected = options.find((option) => option.id === pickedId) ?? defaultApproval(options);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PackDraft>({ quantity: '', days: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof PackDraft, string>>>({});
  const [busy, setBusy] = useState(false);

  function startEditing() {
    setDraft({ quantity: String(selected.quantity), days: String(selected.days) });
    setErrors({});
    setEditing(true);
  }

  async function run(action: () => Promise<void>, doneMessage: string) {
    setBusy(true);
    try {
      await action();
      await onResolved(doneMessage);
    } catch (error) {
      console.error('No se pudo resolver la solicitud', error);
      showToast(describeTeacherError(error, bookable), 'error');
    } finally {
      setBusy(false);
    }
  }

  function approve() {
    const checked = editing
      ? validatePack(draft)
      : {
          value: { quantity: selected.quantity, days: selected.days, people: selected.people },
          errors: {},
        };
    setErrors(checked.errors);
    const { value } = checked;
    if (!value) return;
    void run(
      () => approveRequest(getSupabase(), bookingId, value),
      `Aprobamos a ${fullName} con ${creditsLabel(value.quantity)}.`,
    );
  }

  const pack = editing ? validatePack(draft).value : selected;

  const reject = () =>
    void run(
      () => rejectRequest(getSupabase(), bookingId),
      `Rechazamos la solicitud de ${fullName}.`,
    );

  // The student already has credits (the shop validates every booking): one tap confirms and
  // takes a credit; no pack to load.
  if (credits !== null && credits > 0) {
    return (
      <View className="gap-3 self-stretch">
        <Text className="font-body text-small text-inkSoft">{balanceLabel(credits)}</Text>
        <View className="flex-row gap-2">
          <Button
            label="Confirmar reserva"
            loading={busy}
            onPress={() =>
              void run(
                () => validateRequest(getSupabase(), bookingId),
                `Confirmamos la reserva de ${fullName}.`,
              )
            }
          />
          <Button label="Rechazar" variant="ghost" disabled={busy} onPress={reject} />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-3 self-stretch">
      {credits === null ? null : (
        <Text className="font-body text-small text-inkSoft">{balanceLabel(credits)}</Text>
      )}
      {options.length > 0 ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Qué cargarle" className="gap-2">
          {options.map((option) => (
            <PriceChoice
              key={option.id}
              option={option}
              selected={option.id === selected.id}
              onPress={() => setPickedId(option.id)}
            />
          ))}
        </View>
      ) : null}
      {editing ? (
        <PanelModal onClose={() => setEditing(false)}>
          <ModalHeader title={`Editar pack · ${fullName}`} onClose={() => setEditing(false)} />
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
            {pack ? approvalSummary(pack, bookable) : 'Poné cuántos créditos y cuántos días.'}
          </Text>
          <View className="flex-row gap-2">
            <Button label="Aprobar" loading={busy} onPress={approve} />
            <Button
              label="Cancelar"
              variant="ghost"
              disabled={busy}
              onPress={() => setEditing(false)}
            />
          </View>
        </PanelModal>
      ) : (
        <Text className="font-body text-caption text-inkSoft">
          {pack ? approvalSummary(pack, bookable) : 'Poné cuántos créditos y cuántos días.'}
        </Text>
      )}
      <View className="flex-row gap-2">
        <Button label="Aprobar" loading={busy} onPress={approve} />
        <IconButton icon="pencil" label="Editar" disabled={busy} onPress={startEditing} />
        <Button label="Rechazar" variant="ghost" disabled={busy} onPress={reject} />
      </View>
    </View>
  );
}
