import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { formatDay } from '@/ui/dateFieldLogic';

/** A saved closure: days are "YYYY-MM-DD" in the business' local calendar. */
export type ClosedPeriod = {
  id: string;
  fromDay: string;
  toDay: string;
  reason: string | null;
};

/** What closing a range would cancel: classes and the live bookings inside them. */
export type ClosePreview = { sessions: number; bookings: number };

export type CloseDraft = { from: string; to: string; reason: string };
export type CloseDraftErrors = Partial<Record<keyof CloseDraft, string>>;

export const REASON_MAX = 60;
const MAX_SPAN_DAYS = 365;

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
}

/** The range for the form (days are "YYYY-MM-DD"); an empty "Hasta" means a single day (a holiday). */
export function draftRange(draft: CloseDraft): { from: string; to: string } | null {
  if (draft.from === '') return null;
  return { from: draft.from, to: draft.to === '' ? draft.from : draft.to };
}

export function validateCloseDraft(draft: CloseDraft, todayIso: string): CloseDraftErrors {
  const errors: CloseDraftErrors = {};
  if (draft.from === '') errors.from = 'Elegí desde qué día.';
  else if (draft.from < todayIso) errors.from = 'No se pueden cerrar días que ya pasaron.';
  if (draft.to !== '' && draft.from !== '') {
    if (draft.to < draft.from) errors.to = 'Tiene que ser el mismo día o después.';
    else if (daysBetween(draft.from, draft.to) > MAX_SPAN_DAYS) {
      errors.to = 'Cerrá hasta un año por vez.';
    }
  }
  if (draft.reason.trim().length > REASON_MAX) {
    errors.reason = `Hasta ${REASON_MAX} letras.`;
  }
  return errors;
}

/** "24/12/2026" for one day, "24/12/2026 al 31/12/2026" for a range. */
export function periodLabel(period: Pick<ClosedPeriod, 'fromDay' | 'toDay'>): string {
  return period.fromDay === period.toDay
    ? formatDay(period.fromDay)
    : `${formatDay(period.fromDay)} al ${formatDay(period.toDay)}`;
}

/** The period that covers a day, if the shop is closed then. */
export function closedPeriodOn(periods: ClosedPeriod[], dayIso: string): ClosedPeriod | undefined {
  return periods.find((p) => p.fromDay <= dayIso && dayIso <= p.toDay);
}

/** "YYYY-MM-DD" of a wall-clock date (fields read as Buenos Aires, see calendarLogic). */
export function wallDayIso(wall: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${wall.getFullYear()}-${pad(wall.getMonth() + 1)}-${pad(wall.getDate())}`;
}

/** Confirmation text: how many classes and bookings the closure cancels. */
export function previewMessage(preview: ClosePreview, word: Word, booker: Word): string {
  if (preview.sessions === 0) {
    return phrase('No hay {word} en esos días: solo queda cerrado el calendario.', word, 2);
  }
  const classes = `${phrase('{n} {word}', word, preview.sessions)} ${
    preview.sessions === 1 ? 'se cancela' : 'se cancelan'
  }`;
  const bookings =
    preview.bookings === 0
      ? 'Nadie tiene reservas en esos días.'
      : `${preview.bookings} ${preview.bookings === 1 ? 'reserva' : 'reservas'} de ${phrase('{word}', booker, 2)}: les devolvemos los créditos que ya gastaron.`;
  return `${classes}. ${bookings}`;
}

/** What deleting a closure does and does not undo (shown before confirming). */
export function deleteWarning(word: Word): string {
  return phrase(
    '{Word} de esos días vuelven al calendario, pero las reservas que se cancelaron no se restauran.',
    word,
    2,
  );
}

const SERVER_MESSAGES: Record<string, string> = {
  invalid_range: 'Revisá las fechas: el hasta no puede ser antes que el desde.',
  past_range: 'No se pueden cerrar días que ya pasaron.',
  overlaps_existing: 'Esos días se pisan con otro cierre que ya cargaste.',
  invalid_reason: `El motivo puede tener hasta ${REASON_MAX} letras.`,
  period_over: 'Ese cierre ya terminó.',
};

/** Spanish text for a known server error, or null if it is unexpected. */
export function closeErrorMessage(error: unknown): string | null {
  const message = error instanceof Error ? error.message : '';
  return SERVER_MESSAGES[message] ?? null;
}
