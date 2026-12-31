import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { loadStudents } from '@/features/teacher/teacherApi';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ModalHeader } from '@/ui/ModalHeader';
import { ReadValue } from '@/ui/ReadValue';
import { SectionHeader } from '@/ui/SectionHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { previewBookingModeChange, setBookingMode } from './bookingModeApi';
import {
  bookingModeErrorMessage,
  changeLines,
  creditHolders,
  missingMessages,
  modeCopy,
  type BookingMode,
  type CreditHolders,
  type ModeChangePreview,
} from './bookingModeLogic';
import { BookingModeCards } from './BookingModeCards';

type Props = {
  businessId: string;
  mode: BookingMode;
  onChanged: (mode: BookingMode) => void;
};

type Step =
  | { kind: 'choose'; choice: BookingMode; missing: string[] }
  | { kind: 'confirm'; target: BookingMode; preview: ModeChangePreview; credits: CreditHolders };

const MAX_NAMES = 5;

/** "¿Cómo reservan tus clientes?": the format of the shop, with the pencil and a confirm step. */
export function BookingModeSection({ businessId, mode, onChanged }: Props) {
  const showToast = useToast();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const { booker, bookable } = useBusinessVocabulary(businessId);
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const title = phrase('¿Cómo reservan tus {word}?', booker, 2);
  const current = modeCopy(mode, booker);

  /** Looks at what the other format needs and would do; shows what is missing, or the confirm. */
  async function review(target: BookingMode) {
    if (target === mode) {
      setStep(null);
      return;
    }
    setBusy(true);
    try {
      const client = getSupabase();
      const preview = await previewBookingModeChange(client, businessId, target);
      if (preview.missing.length > 0) {
        setStep({ kind: 'choose', choice: target, missing: missingMessages(preview.missing) });
        return;
      }
      // Credits are for the fixed slots: they are not converted, so the shop sees who has some.
      const credits =
        target === 'free' ? creditHolders(await loadStudents(client, businessId)) : EMPTY_CREDITS;
      setStep({ kind: 'confirm', target, preview, credits });
    } catch (error) {
      console.error('No se pudo revisar el cambio de formato', error);
      showToast('No pudimos revisar el cambio. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirm(target: BookingMode) {
    setBusy(true);
    try {
      await setBookingMode(getSupabase(), businessId, target);
    } catch (error) {
      console.error('No se pudo cambiar el formato de reserva', error);
      showToast(bookingModeErrorMessage(error), 'error');
      setBusy(false);
      return;
    }
    setBusy(false);
    setStep(null);
    onChanged(target);
    // The Agenda stays mounted: it must stop (or start) offering schedules right away.
    await queryClient.invalidateQueries({ queryKey: queryKeys.scheduleBase(userId ?? '') });
    showToast('Listo, cambiamos cómo reservan.', 'success');
  }

  return (
    <Card>
      <SectionHeader
        title={title}
        editLabel="Editar cómo reservan"
        onEdit={() => setStep({ kind: 'choose', choice: mode, missing: [] })}
      />
      <ReadValue label={current.title} value={current.description} />
      {step ? (
        <PanelModal onClose={busy ? () => undefined : () => setStep(null)}>
          <ModalHeader title={title} disabled={busy} onClose={() => setStep(null)} />
          {step.kind === 'choose' ? (
            <ChooseStep
              step={step}
              busy={busy}
              booker={booker}
              onChange={(choice) => setStep({ kind: 'choose', choice, missing: [] })}
              onAccept={() => void review(step.choice)}
              onCancel={() => setStep(null)}
            />
          ) : (
            <ConfirmStep
              step={step}
              busy={busy}
              lines={changeLines(step.target, step.preview, bookable)}
              targetTitle={modeCopy(step.target, booker).title}
              onConfirm={() => void confirm(step.target)}
              onDismiss={() => setStep(null)}
            />
          )}
        </PanelModal>
      ) : null}
    </Card>
  );
}

const EMPTY_CREDITS: CreditHolders = { count: 0, total: 0, names: [] };

function ChooseStep({
  step,
  busy,
  booker,
  onChange,
  onAccept,
  onCancel,
}: {
  step: Extract<Step, { kind: 'choose' }>;
  busy: boolean;
  booker: Parameters<typeof BookingModeCards>[0]['booker'];
  onChange: (mode: BookingMode) => void;
  onAccept: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <BookingModeCards value={step.choice} onChange={onChange} booker={booker} disabled={busy} />
      {step.missing.length > 0 ? (
        <View accessibilityRole="alert" className="gap-1 self-stretch">
          <Text className="font-bodyStrong text-body text-ink">Todavía no se puede activar.</Text>
          {step.missing.map((text) => (
            <Text key={text} className="font-body text-body text-ink">
              {`• ${text}`}
            </Text>
          ))}
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label="Aceptar" loading={busy} onPress={onAccept} />
        <Button label="Cancelar" variant="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </>
  );
}

function ConfirmStep({
  step,
  busy,
  lines,
  targetTitle,
  onConfirm,
  onDismiss,
}: {
  step: Extract<Step, { kind: 'confirm' }>;
  busy: boolean;
  lines: string[];
  targetTitle: string;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const { credits } = step;
  const shown = credits.names.slice(0, MAX_NAMES).join(', ');
  const rest = credits.names.length - MAX_NAMES;
  return (
    <>
      <Text className="font-bodyStrong text-body text-ink">
        {`¿Cambiar a ${targetTitle.toLowerCase()}?`}
      </Text>
      {lines.map((line) => (
        <Text key={line} className="font-body text-body text-ink">
          {line}
        </Text>
      ))}
      {credits.count > 0 ? (
        <View className="gap-1 self-stretch rounded-card border-2 border-hairline p-3">
          <Text className="font-bodyStrong text-body text-ink">
            {`${credits.count} ${credits.count === 1 ? 'persona tiene' : 'personas tienen'} créditos sin usar (${credits.total} en total).`}
          </Text>
          <Text className="font-body text-body text-ink">
            Los créditos sirven para los horarios fijos que quedan: no se convierten a servicios ni
            se borran. Conviene avisarles antes de cambiar.
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            {rest > 0 ? `${shown} y ${rest} más.` : `${shown}.`}
          </Text>
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label="Cambiar" loading={busy} onPress={onConfirm} />
        <Button label="No, dejarlo como está" variant="ghost" disabled={busy} onPress={onDismiss} />
      </View>
    </>
  );
}
