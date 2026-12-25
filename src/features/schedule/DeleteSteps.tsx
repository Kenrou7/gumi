import { phrase, type Word } from '@/features/vocabulary/vocabulary';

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
  word: Word;
  booker: Word;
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
  word,
  booker,
  started,
  busy,
  onStep,
  onBack,
  onDeleteSchedule,
  onDeleteThisClass,
  onCancelClass,
}: Props) {
  const blocker = thisClassDeleteBlocker(started, word);
  const weekly = session.templateId !== null;

  switch (step) {
    case 'delete-scope':
      return (
        <ScopeChoice
          word={word}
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
          message={`Se borra el horario semanal y ${phrase('l{a/o} {word} futur{a/o} que no tengan reservas', word, 2)}.`}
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
              ? phrase('¿Borrar est{a/e} {word}? Las otras semanas del horario no cambian.', word)
              : phrase('¿Borrar est{a/e} {word}?', word)
          }
          confirmLabel="Sí, borrar"
          dismissLabel={`No, dejar${phrase('{la/lo}', word)}`}
          busy={busy}
          onConfirm={onDeleteThisClass}
          onDismiss={onBack}
        />
      );
    case 'offer-cancel':
      return (
        <ConfirmChoice
          message={`${phrase('Est{a/e} {word}', word)} tiene ${placesLabel(session.booked)}, así que no se puede borrar. Podés cancelar${phrase('{la/lo}', word)}: se devuelven los créditos y les avisamos a tus ${booker.plural}.`}
          confirmLabel={`Sí, cancelar${phrase('{la/lo}', word)}`}
          dismissLabel={`No, dejar${phrase('{la/lo}', word)}`}
          busy={busy}
          onConfirm={onCancelClass}
          onDismiss={onBack}
        />
      );
  }
}
