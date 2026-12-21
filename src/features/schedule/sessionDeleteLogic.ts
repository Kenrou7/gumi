import type { CalendarSession } from './calendarLogic';

/** Steps of "Borrar": pick the scope, confirm what goes, or offer to cancel a booked class. */
export type DeleteStep =
  'delete-scope' | 'confirm-delete-schedule' | 'confirm-delete-session' | 'offer-cancel';

export const DELETE_STEPS: readonly DeleteStep[] = [
  'delete-scope',
  'confirm-delete-schedule',
  'confirm-delete-session',
  'offer-cancel',
];

export function isDeleteStep(step: string): step is DeleteStep {
  return (DELETE_STEPS as readonly string[]).includes(step);
}

/** What "Solo esta clase" leads to: a class with bookings is cancelled instead of deleted. */
export function thisClassDeleteStep(session: CalendarSession): DeleteStep {
  return session.booked > 0 ? 'offer-cancel' : 'confirm-delete-session';
}

/** First step after the trash icon: a class without a weekly schedule skips the scope choice. */
export function firstDeleteStep(session: CalendarSession): DeleteStep {
  return session.templateId === null ? thisClassDeleteStep(session) : 'delete-scope';
}

/** Why "Solo esta clase" can't be deleted, or null when it can. */
export function thisClassDeleteBlocker(started: boolean): string | null {
  return started ? 'Esta clase ya empezó: no se puede borrar.' : null;
}

/** The trash icon is pointless when nothing can be deleted: a started class with no schedule. */
export function canOfferDelete(session: CalendarSession, started: boolean): boolean {
  return session.templateId !== null || !started;
}

export function placesLabel(booked: number): string {
  return booked === 1 ? '1 lugar reservado' : `${booked} lugares reservados`;
}

const SERVER_MESSAGES: Record<string, string> = {
  session_has_bookings: 'Esta clase tiene reservas, así que no se puede borrar.',
  session_started: 'Esta clase ya empezó: no se puede borrar.',
};

/** Spanish text for a known delete_class_session error, or null if it is unexpected. */
export function deleteSessionErrorMessage(error: unknown): string | null {
  const message = error instanceof Error ? error.message : '';
  return SERVER_MESSAGES[message] ?? null;
}
