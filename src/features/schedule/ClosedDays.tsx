import { useState } from 'react';
import { Text, View } from 'react-native';

import type { BusinessVocabulary } from '@/features/vocabulary/businessVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { DateField } from '@/ui/DateField';
import { IconButton } from '@/ui/IconButton';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { closeDays, deleteClosedPeriod, previewCloseDays } from './closedDaysApi';
import {
  REASON_MAX,
  closeErrorMessage,
  deleteWarning,
  draftRange,
  periodLabel,
  previewMessage,
  validateCloseDraft,
  type CloseDraft,
  type CloseDraftErrors,
  type ClosedPeriod,
  type ClosePreview,
} from './closedDaysLogic';
import { PanelModal } from './PanelModal';

type Props = {
  businessId: string;
  vocabulary: BusinessVocabulary;
  /** Today's date in the business' calendar, "YYYY-MM-DD". */
  todayIso: string;
  periods: ClosedPeriod[];
  onClose: () => void;
  /** After closing or deleting: the screen reloads the calendar and the list. */
  onChanged: (message: string) => Promise<void>;
};

const EMPTY_DRAFT: CloseDraft = { from: '', to: '', reason: '' };

type Step =
  | { kind: 'list' }
  | { kind: 'form' }
  | { kind: 'confirm'; preview: ClosePreview }
  | { kind: 'delete'; period: ClosedPeriod };

function stepTitle(step: Step): string {
  if (step.kind === 'list') return 'Días cerrados';
  return step.kind === 'delete' ? 'Borrar el cierre' : 'Cerrar días';
}

/** "Días cerrados": holidays and vacations in one modal, showing what a closure cancels before confirming. */
export function ClosedDays({
  businessId,
  vocabulary,
  todayIso,
  periods,
  onClose,
  onChanged,
}: Props) {
  const showToast = useToast();
  const [step, setStep] = useState<Step>({ kind: 'list' });
  const [draft, setDraft] = useState<CloseDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<CloseDraftErrors>({});
  const [busy, setBusy] = useState(false);

  function backToList() {
    setStep({ kind: 'list' });
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setBusy(false);
  }

  function fail(error: unknown, fallback: string) {
    const known = closeErrorMessage(error);
    if (!known) console.error(fallback, error);
    showToast(known ?? `${fallback} Probá de nuevo.`, 'error');
    setBusy(false);
  }

  async function review() {
    const found = validateCloseDraft(draft, todayIso);
    setErrors(found);
    const range = draftRange(draft);
    if (Object.keys(found).length > 0 || !range) return;
    setBusy(true);
    try {
      const preview = await previewCloseDays(getSupabase(), businessId, range.from, range.to);
      setStep({ kind: 'confirm', preview });
      setBusy(false);
    } catch (error) {
      fail(error, 'No pudimos revisar esos días.');
    }
  }

  async function confirm() {
    const range = draftRange(draft);
    if (!range) return;
    setBusy(true);
    try {
      await closeDays(getSupabase(), businessId, range.from, range.to, draft.reason);
      onClose();
      await onChanged('Cerramos esos días.');
    } catch (error) {
      fail(error, 'No pudimos cerrar esos días.');
    }
  }

  async function removePeriod(period: ClosedPeriod) {
    setBusy(true);
    try {
      await deleteClosedPeriod(getSupabase(), period.id);
      backToList();
      await onChanged('Borramos el cierre.');
    } catch (error) {
      fail(error, 'No pudimos borrar el cierre.');
    }
  }

  return (
    <PanelModal onClose={onClose} dirty={step.kind === 'form' && draft !== EMPTY_DRAFT}>
      <ModalHeader title={stepTitle(step)} onClose={onClose} disabled={busy} />
      {step.kind === 'list' ? (
        <View className="gap-3">
          <Text className="font-body text-body text-inkSoft">
            Feriados y vacaciones: cancelás todo lo de esos días de una vez.
          </Text>
          {periods.map((period) => (
            <View key={period.id} className="flex-row items-center gap-2">
              <View className="flex-1">
                <Text className="font-bodyBold text-body text-ink">{periodLabel(period)}</Text>
                {period.reason ? (
                  <Text className="font-body text-caption text-inkSoft">{period.reason}</Text>
                ) : null}
              </View>
              <IconButton
                icon="trash-outline"
                label={`Borrar el cierre del ${periodLabel(period)}`}
                onPress={() => setStep({ kind: 'delete', period })}
              />
            </View>
          ))}
          <View className="flex-row">
            <Button label="Cerrar días" onPress={() => setStep({ kind: 'form' })} />
          </View>
        </View>
      ) : null}
      {step.kind === 'form' ? (
        <View className="gap-3">
          <DateField
            label="Desde"
            value={draft.from}
            onChange={(from) => setDraft({ ...draft, from, to: draft.to < from ? '' : draft.to })}
            minDay={todayIso}
            startDay={todayIso}
            error={errors.from}
          />
          <DateField
            label="Hasta"
            hint="Dejalo vacío si es un solo día (un feriado)."
            value={draft.to}
            onChange={(to) => setDraft({ ...draft, to })}
            minDay={draft.from || todayIso}
            startDay={draft.from || todayIso}
            error={errors.to}
            clearable
          />
          <TextField
            label="Motivo (opcional)"
            hint="Ej.: Vacaciones, Feriado"
            value={draft.reason}
            onChangeText={(reason) => setDraft({ ...draft, reason })}
            error={errors.reason}
            maxLength={REASON_MAX}
          />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Ver qué se cancela" loading={busy} onPress={() => void review()} />
            <Button label="Volver" variant="ghost" onPress={backToList} />
          </View>
        </View>
      ) : null}
      {step.kind === 'confirm' ? (
        <View className="gap-3">
          <Text className="font-body text-body text-ink">
            {previewMessage(step.preview, vocabulary.bookable, vocabulary.booker)}
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            Si después borrás el cierre, las reservas canceladas no se restauran.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, cerrar esos días" loading={busy} onPress={() => void confirm()} />
            <Button
              label="No, volver"
              variant="ghost"
              disabled={busy}
              onPress={() => setStep({ kind: 'form' })}
            />
          </View>
        </View>
      ) : null}
      {step.kind === 'delete' ? (
        <View className="gap-3">
          <Text className="font-body text-body text-ink">
            {periodLabel(step.period)}
            {step.period.reason ? ` · ${step.period.reason}` : ''}
          </Text>
          <Text className="font-body text-body text-ink">{deleteWarning(vocabulary.bookable)}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label="Sí, borrar el cierre"
              loading={busy}
              onPress={() => void removePeriod(step.period)}
            />
            <Button label="No, dejarlo" variant="ghost" disabled={busy} onPress={backToList} />
          </View>
        </View>
      ) : null}
    </PanelModal>
  );
}
