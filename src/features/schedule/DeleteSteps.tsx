import type { CalendarSession } from './calendarLogic';
import { ConfirmChoice } from './ConfirmChoice';
import { ScopeChoice } from './ScopeChoice';
import {
  placesLabel,
  thisClassDeleteBlocker,
  thisClassDeleteStep,
  type DeleteStep,
} from './sessionDeleteLogic';

type Props = {
  step: DeleteStep;
  session: CalendarSession;
  started: boolean;
  busy: boolean;
  onStep: (step: DeleteStep) => void;
  onBack: () => void;
  onDeleteSchedule: () => void;
  onDeleteThisClass: () => void;
  onCancelClass: () => void;
};

/**
 * "Borrar" from the class panel: the scope, then a confirmation. A class with bookings is not
 * deleted: the panel offers to cancel it (credits back, students notified) instead.
 */
export function DeleteSteps({
  step,
  session,
  started,
  busy,
  onStep,
  onBack,
  onDeleteSchedule,
  onDeleteThisClass,
  onCancelClass,
}: Props) {
  const blocker = thisClassDeleteBlocker(started);
  const weekly = session.templateId !== null;

  switch (step) {
    case 'delete-scope':
      return (
        <ScopeChoice
          title="Borrar"
          onThisClass={blocker ? undefined : () => onStep(thisClassDeleteStep(session))}
          thisClassBlocker={blocker ?? undefined}
          allWeeksEnabled={weekly}
          onAllWeeks={() => onStep('confirm-delete-schedule')}
          onBack={onBack}
        />
      );
    case 'confirm-delete-schedule':
      return (
        <ConfirmChoice
          message="Se borra el horario semanal y las clases futuras que no tengan reservas."
          confirmLabel="Sí, borrar el horario"
          dismissLabel="No, dejarlo"
          busy={busy}
          onConfirm={onDeleteSchedule}
          onDismiss={onBack}
        />
      );
    case 'confirm-delete-session':
      return (
        <ConfirmChoice
          message={
            weekly
              ? '¿Borrar esta clase? Las otras semanas del horario no cambian.'
              : '¿Borrar esta clase?'
          }
          confirmLabel="Sí, borrar"
          dismissLabel="No, dejarla"
          busy={busy}
          onConfirm={onDeleteThisClass}
          onDismiss={onBack}
        />
      );
    case 'offer-cancel':
      return (
        <ConfirmChoice
          message={`Esta clase tiene ${placesLabel(session.booked)}, así que no se puede borrar. Podés cancelarla: se devuelven los créditos y les avisamos a los alumnos.`}
          confirmLabel="Sí, cancelarla"
          dismissLabel="No, dejarla"
          busy={busy}
          onConfirm={onCancelClass}
          onDismiss={onBack}
        />
      );
  }
}
