import { useState } from 'react';
import { Text, View } from 'react-native';

import type { BusinessVocabulary } from '@/features/vocabulary/businessVocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DateField } from '@/ui/DateField';
import { IconButton } from '@/ui/IconButton';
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
  /** After closing or deleting: the screen reloads the calendar and the list. */
  onChanged: (message: string) => Promise<void>;
};

const EMPTY_DRAFT: CloseDraft = { from: '', to: '', reason: '' };

type Step = { kind: 'form' } | { kind: 'confirm'; preview: ClosePreview };

/** "Cerrar días": holidays and vacations, with what each closure cancels shown before confirming. */
export function ClosedDays({ businessId, vocabulary, todayIso, periods, onChanged }: Props) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ kind: 'form' });
  const [draft, setDraft] = useState<CloseDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<CloseDraftErrors>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<ClosedPeriod | null>(null);

  function close() {
    setOpen(false);
    setStep({ kind: 'form' });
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
      close();
      await onChanged('Cerramos esos días.');
    } catch (error) {
      fail(error, 'No pudimos cerrar esos días.');
    }
  }

  async function removePeriod(period: ClosedPeriod) {
    setBusy(true);
    try {
      await deleteClosedPeriod(getSupabase(), period.id);
      setDeleting(null);
      setBusy(false);
      await onChanged('Borramos el cierre.');
    } catch (error) {
      fail(error, 'No pudimos borrar el cierre.');
    }
  }

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Días cerrados
      </Text>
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
            onPress={() => setDeleting(period)}
          />
        </View>
      ))}
      <View className="flex-row">
        <Button label="Cerrar días" variant="secondary" onPress={() => setOpen(true)} />
      </View>

      {open ? (
        <PanelModal onClose={close} dirty={step.kind === 'form' && draft !== EMPTY_DRAFT}>
          <View className="flex-row items-center justify-between gap-2">
            <Text accessibilityRole="header" className="flex-1 font-heading text-title text-ink">
              Cerrar días
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={close} />
          </View>
          {step.kind === 'form' ? (
            <View className="gap-3">
              <DateField
                label="Desde"
                value={draft.from}
                onChange={(from) =>
                  setDraft({ ...draft, from, to: draft.to < from ? '' : draft.to })
                }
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
              <View className="flex-row gap-2">
                <Button label="Ver qué se cancela" loading={busy} onPress={() => void review()} />
              </View>
            </View>
          ) : (
            <View className="gap-3">
              <Text className="font-body text-body text-ink">
                {previewMessage(step.preview, vocabulary.bookable, vocabulary.booker)}
              </Text>
              <Text className="font-body text-caption text-inkSoft">
                Si después borrás el cierre, las reservas canceladas no se restauran.
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label="Sí, cerrar esos días"
                  loading={busy}
                  onPress={() => void confirm()}
                />
                <Button
                  label="No, volver"
                  variant="ghost"
                  disabled={busy}
                  onPress={() => setStep({ kind: 'form' })}
                />
              </View>
            </View>
          )}
        </PanelModal>
      ) : null}

      {deleting ? (
        <PanelModal onClose={() => setDeleting(null)}>
          <View className="flex-row items-center justify-between gap-2">
            <Text accessibilityRole="header" className="flex-1 font-heading text-title text-ink">
              Borrar el cierre
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={() => setDeleting(null)} />
          </View>
          <Text className="font-body text-body text-ink">
            {periodLabel(deleting)}
            {deleting.reason ? ` · ${deleting.reason}` : ''}
          </Text>
          <Text className="font-body text-body text-ink">{deleteWarning(vocabulary.bookable)}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label="Sí, borrar el cierre"
              loading={busy}
              onPress={() => void removePeriod(deleting)}
            />
            <Button
              label="No, dejarlo"
              variant="ghost"
              disabled={busy}
              onPress={() => setDeleting(null)}
            />
          </View>
        </PanelModal>
      ) : null}
    </Card>
  );
}
