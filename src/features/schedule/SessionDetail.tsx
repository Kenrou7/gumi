import { useState } from 'react';
import { Text, View } from 'react-native';

import { RosterPanel } from '@/features/teacher/RosterPanel';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import type { CalendarSession } from './calendarLogic';
import { ConfirmChoice } from './ConfirmChoice';
import { PanelModal } from './PanelModal';
import { DeleteSteps } from './DeleteSteps';
import { ScopeChoice } from './ScopeChoice';
import { SessionEditForm } from './SessionEditForm';
import { cancelSession, deleteSession, deleteSlot } from './scheduleApi';
import { agendaCountIsStale, formatSessionStart, type Slot } from './scheduleLogic';
import {
  canOfferDelete,
  deleteSessionErrorMessage,
  firstDeleteStep,
  isDeleteStep,
  type DeleteStep,
} from './sessionDeleteLogic';
import { staleScheduleTime } from './sessionEditLogic';

type Step = 'detail' | 'edit-scope' | 'edit-session' | 'confirm-cancel' | DeleteStep;

type Props = {
  session: CalendarSession;
  businessId: string;
  /** The recurring schedule this class comes from, to spot a class left on an old hour. */
  slot?: Slot;
  onClose: () => void;
  /** "Todas las semanas" was chosen: edit the recurring schedule this class comes from. */
  onEditSchedule: (templateId: string) => void;
  /** Something changed in the database: show the message and reload the agenda. */
  onChanged: (message: string) => Promise<void>;
  /** Someone was approved, added or marked present: reload the agenda but keep this open. */
  onRosterChanged: () => void;
};

/**
 * One class: occupancy, roster/attendance, and the teacher's actions. Cancelling it (holiday)
 * refunds the credits of the people booked; deleting it is only for classes nobody booked.
 */
export function SessionDetail({
  session,
  businessId,
  slot,
  onClose,
  onEditSchedule,
  onChanged,
  onRosterChanged,
}: Props) {
  const showToast = useToast();
  const [step, setStep] = useState<Step>('detail');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const cancelled = session.status === 'cancelled';
  // Fixed when the panel opens; it closes after every change anyway.
  const [now] = useState(() => Date.now());
  const started = new Date(session.startsAt).getTime() <= now;
  const open = !cancelled && new Date(session.endsAt).getTime() > now;
  const { templateId } = session;
  const staleTime = staleScheduleTime(session, slot);
  const canEditSession = !cancelled && !started;
  const [suggested, setSuggested] = useState<string | undefined>();
  const back = () => setStep('detail');

  /** `explain` turns a known server error into its own message instead of the generic one. */
  async function run(
    action: () => Promise<string>,
    failure: string,
    explain?: (error: unknown) => string | null,
  ) {
    setBusy(true);
    try {
      await onChanged(await action());
    } catch (error) {
      console.error(failure, error);
      showToast(explain?.(error) ?? `${failure}. Probá de nuevo.`, 'error');
      setBusy(false);
    }
  }

  const cancelClass = () =>
    run(async () => {
      const bookings = await cancelSession(getSupabase(), session.id);
      if (bookings === 0) return 'Cancelamos la clase.';
      return `Cancelamos la clase y ${bookings} ${bookings === 1 ? 'reserva' : 'reservas'}.`;
    }, 'No pudimos cancelar la clase');

  const deleteThisClass = () =>
    run(
      async () => {
        await deleteSession(getSupabase(), session.id);
        return 'Borramos la clase.';
      },
      'No pudimos borrar la clase',
      deleteSessionErrorMessage,
    );

  const deleteSchedule = () =>
    run(async () => {
      if (!templateId) throw new Error('class has no schedule');
      await deleteSlot(getSupabase(), templateId);
      return 'Borramos el horario.';
    }, 'No pudimos borrar el horario');

  return (
    <PanelModal onClose={onClose} dirty={dirty}>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        {session.title}
      </Text>
      <Text className="font-bodyStrong text-body text-ink">
        {formatSessionStart(session.startsAt)}
      </Text>
      <Text className="font-body text-body text-inkSoft">
        {cancelled
          ? 'Clase cancelada'
          : `Reservados: ${session.booked} de ${session.capacity} lugares`}
      </Text>

      {session.rescheduled && !cancelled ? (
        <Text className="font-bodyStrong text-caption text-ink">↻ Cambió de horario</Text>
      ) : null}

      {step === 'edit-session' ? (
        <SessionEditForm
          session={session}
          suggestedTime={suggested}
          onSaved={onChanged}
          onBack={back}
          onDirtyChange={setDirty}
        />
      ) : null}

      {step === 'edit-scope' ? (
        <ScopeChoice
          title="Editar"
          onThisClass={
            canEditSession
              ? () => {
                  setSuggested(undefined);
                  setStep('edit-session');
                }
              : undefined
          }
          thisClassBlocker={cancelled ? 'Esta clase está cancelada.' : 'Esta clase ya empezó.'}
          allWeeksEnabled={templateId !== null}
          onAllWeeks={() => templateId && onEditSchedule(templateId)}
          onBack={back}
        />
      ) : null}

      {isDeleteStep(step) ? (
        <DeleteSteps
          step={step}
          session={session}
          started={started}
          busy={busy}
          onStep={setStep}
          onBack={back}
          onDeleteSchedule={() => void deleteSchedule()}
          onDeleteThisClass={() => void deleteThisClass()}
          onCancelClass={() => void cancelClass()}
        />
      ) : null}

      {step === 'confirm-cancel' ? (
        <ConfirmChoice
          message="Se cancelan las reservas y se devuelven los créditos."
          confirmLabel="Cancelar clase"
          dismissLabel="Volver"
          busy={busy}
          onConfirm={() => void cancelClass()}
          onDismiss={back}
        />
      ) : null}

      {step === 'detail' ? (
        <>
          {cancelled ? null : (
            <>
              <Text accessibilityRole="header" className="font-heading text-lead text-ink">
                Quién viene
              </Text>
              <RosterPanel
                sessionId={session.id}
                businessId={businessId}
                capacity={session.capacity}
                onChanged={onRosterChanged}
                onLoaded={(count) => {
                  if (agendaCountIsStale(session.booked, count)) onRosterChanged();
                }}
                started={started}
                open={open}
              />
            </>
          )}
          <View className="flex-row flex-wrap gap-2">
            <IconButton icon="pencil" label="Editar" onPress={() => setStep('edit-scope')} />
            {canOfferDelete(session, started) ? (
              <IconButton
                icon="trash-outline"
                label="Borrar clase"
                onPress={() => setStep(firstDeleteStep(session))}
              />
            ) : null}
            {cancelled || started ? null : (
              <IconButton
                icon="calendar-clear-outline"
                label="Cancelar esta clase"
                onPress={() => setStep('confirm-cancel')}
              />
            )}
          </View>
          {staleTime && canEditSession ? (
            <View className="gap-2">
              <Text className="font-body text-caption text-inkSoft">
                Esta clase quedó a una hora distinta de la del horario semanal ({staleTime}).
              </Text>
              <View className="flex-row">
                <Button
                  label={`Moverla a las ${staleTime}`}
                  variant="secondary"
                  onPress={() => {
                    setSuggested(staleTime);
                    setStep('edit-session');
                  }}
                />
              </View>
            </View>
          ) : null}
          {started && !cancelled ? (
            <Text className="font-body text-caption text-inkSoft">Ya empezó</Text>
          ) : null}
          <Button label="Cerrar" variant="ghost" onPress={onClose} />
        </>
      ) : null}
    </PanelModal>
  );
}
