import { phrase, type Word } from '@/features/vocabulary/vocabulary';

import { fromWallClock, toWallClock, type CalendarSession } from './calendarLogic';
import { CAPACITY_MAX, DURATION_MAX, normalizeTime, type Slot } from './scheduleLogic';

/** Fields of the "Solo esta clase" form. Date is "DD/MM/AAAA", time is "HH:MM". */
export type SessionDraft = {
  date: string;
  startTime: string;
  durationMinutes: string;
  capacity: string;
};
export type SessionDraftErrors = Partial<Record<keyof SessionDraft, string>>;

const DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function clock(wall: Date): string {
  return `${pad(wall.getHours())}:${pad(wall.getMinutes())}`;
}

export function sessionToDraft(session: CalendarSession): SessionDraft {
  const start = toWallClock(new Date(session.startsAt));
  const minutes = Math.round(
    (new Date(session.endsAt).getTime() - new Date(session.startsAt).getTime()) / 60_000,
  );
  return {
    date: `${pad(start.getDate())}/${pad(start.getMonth() + 1)}/${start.getFullYear()}`,
    startTime: clock(start),
    durationMinutes: String(minutes),
    capacity: String(session.capacity),
  };
}

function parsePositiveInt(raw: string): number | null {
  return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : null;
}

/** The real instant for the draft's date and time (Buenos Aires), or null if either is invalid. */
export function draftStart(draft: SessionDraft): Date | null {
  const date = DATE_PATTERN.exec(draft.date.trim());
  const time = normalizeTime(draft.startTime);
  if (!date || !time) return null;
  const [day = 0, month = 0, year = 0] = date.slice(1).map(Number);
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  const wall = new Date(year, month - 1, day, hours, minutes);
  // new Date rolls 31/02 over to March: reject it instead of silently moving the class.
  if (wall.getDate() !== day || wall.getMonth() !== month - 1) return null;
  return fromWallClock(wall);
}

export function validateSessionDraft(
  draft: SessionDraft,
  booked: number,
  now: number,
  word: Word,
): SessionDraftErrors {
  const errors: SessionDraftErrors = {};
  if (normalizeTime(draft.startTime) === null) errors.startTime = 'Usá el formato 18:30.';
  const start = draftStart({ ...draft, startTime: '12:00' });
  if (start === null) errors.date = 'Usá el formato 15/12/2026 con una fecha real.';
  else if (errors.startTime === undefined) {
    const full = draftStart(draft);
    if (full && full.getTime() <= now)
      errors.date = phrase('{La/El} {word} tiene que quedar a futuro.', word);
  }
  const duration = parsePositiveInt(draft.durationMinutes);
  if (duration === null || duration < 1 || duration > DURATION_MAX) {
    errors.durationMinutes = `Entre 1 y ${DURATION_MAX} minutos.`;
  }
  const capacity = parsePositiveInt(draft.capacity);
  if (capacity === null || capacity < 1 || capacity > CAPACITY_MAX) {
    errors.capacity = `Entre 1 y ${CAPACITY_MAX} lugares.`;
  } else if (capacity < booked) {
    errors.capacity = `Ya hay ${booked} reservas: el cupo no puede ser menor.`;
  }
  return errors;
}

/**
 * A class with bookings keeps its old hour after the recurring schedule is edited. Returns the
 * schedule's hour when it differs, so the teacher can move the class there.
 */
export function staleScheduleTime(session: CalendarSession, slot: Slot | undefined): string | null {
  if (!slot || session.rescheduled || session.status === 'cancelled') return null;
  const current = clock(toWallClock(new Date(session.startsAt)));
  return current === slot.startTime ? null : slot.startTime;
}

// Templates: `phrase` fills in the word of the class (clase, turno, sesión…).
const SERVER_MESSAGES: Record<string, string> = {
  session_cancelled: '{La/El} {word} está cancelad{a/o}.',
  session_started: '{La/El} {word} ya empezó.',
  start_in_past: '{La/El} {word} tiene que quedar a futuro.',
  invalid_duration: `La duración tiene que ser entre 1 y ${DURATION_MAX} minutos.`,
  invalid_capacity: `El cupo tiene que ser entre 1 y ${CAPACITY_MAX} lugares.`,
  capacity_below_booked: 'El cupo no puede ser menor a las reservas que ya hay.',
  session_conflict: 'Ya hay {una/un} {word} de este horario en ese momento.',
};

/** Spanish text for a known server error, or null if it is unexpected. */
export function rescheduleErrorMessage(error: unknown, word: Word): string | null {
  const message = error instanceof Error ? error.message : '';
  const template = SERVER_MESSAGES[message];
  return template === undefined ? null : phrase(template, word);
}
