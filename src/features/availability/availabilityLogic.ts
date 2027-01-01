import { toWallClock } from '@/features/schedule/calendarLogic';
import { formatDay } from '@/ui/dateFieldLogic';
import { parseTime } from '@/ui/timeFieldLogic';

/** Monday-first display order of the week, as database weekdays (0 = domingo … 6 = sábado). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEKDAY_NAMES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const END_OF_DAY = '24:00';
const MINUTES_PER_DAY = 24 * 60;

/** A window as typed or saved: "HH:MM" strings ("24:00" is the end of the day). */
export type Window = { start: string; end: string };

export type ExceptionKind = 'closed' | 'extra';
export type AvailabilityException = {
  id: string;
  day: string;
  kind: ExceptionKind;
  /** Only for 'extra'. */
  window: Window | null;
};

/** "08:00:00" from the database → "08:00". */
export function trimSeconds(time: string): string {
  return time.slice(0, 5);
}

/** Minutes since midnight of "HH:MM" (an end may be "24:00"); null if invalid. */
export function toMinutes(time: string, allowEndOfDay = false): number | null {
  if (allowEndOfDay && time === END_OF_DAY) return MINUTES_PER_DAY;
  const parts = parseTime(time);
  return parts ? parts.hour * 60 + parts.minute : null;
}

export type WindowErrors = Partial<Record<'start' | 'end', string>>;

export function validateWindow(window: Window): WindowErrors {
  const errors: WindowErrors = {};
  const start = toMinutes(window.start);
  const end = toMinutes(window.end, true);
  if (start === null) errors.start = 'Poné una hora válida, ej. 08:00.';
  if (end === null) errors.end = 'Poné una hora válida, ej. 09:00.';
  if (start !== null && end !== null && end <= start) {
    errors.end = 'El fin tiene que ser después del inicio.';
  }
  return errors;
}

/** Index pairs of windows that overlap (touching at the edge is fine: 8–9 and 9–10 go together). */
export function overlappingPairs(windows: readonly Window[]): [number, number][] {
  const pairs: [number, number][] = [];
  windows.forEach((a, i) => {
    windows.forEach((b, j) => {
      if (j <= i) return;
      const aStart = toMinutes(a.start);
      const aEnd = toMinutes(a.end, true);
      const bStart = toMinutes(b.start);
      const bEnd = toMinutes(b.end, true);
      if (aStart === null || aEnd === null || bStart === null || bEnd === null) return;
      if (aStart < bEnd && bStart < aEnd) pairs.push([i, j]);
    });
  });
  return pairs;
}

/** One error message per window index (its own errors first, then overlaps); empty when all is fine. */
export function validateWindows(windows: readonly Window[]): Record<number, string> {
  const messages: Record<number, string> = {};
  windows.forEach((window, index) => {
    const errors = validateWindow(window);
    const message = errors.start ?? errors.end;
    if (message) messages[index] = message;
  });
  for (const [first, second] of overlappingPairs(windows)) {
    messages[second] ??= `Se pisa con la franja ${first + 1}.`;
  }
  return messages;
}

export function sortWindows(windows: readonly Window[]): Window[] {
  return [...windows].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

/** "8:00 a 9:00" for the list (no leading zero on the hour). */
export function formatWindow(window: Window): string {
  const hour = (time: string) => (time.startsWith('0') ? time.slice(1) : time);
  return `${hour(window.start)} a ${hour(window.end)}`;
}

export function formatWindows(windows: readonly Window[]): string {
  return windows.length === 0 ? 'Sin atención' : sortWindows(windows).map(formatWindow).join(' · ');
}

/** What an exception reads as in the list. */
export function describeException(exception: AvailabilityException): string {
  const day = formatDay(exception.day);
  return exception.kind === 'closed' || !exception.window
    ? `${day} · Cerrado`
    : `${day} · Franja extra de ${formatWindow(exception.window)}`;
}

export type ExceptionDraft = { day: string; kind: ExceptionKind; window: Window };
export type ExceptionErrors = Partial<Record<'day' | 'start' | 'end', string>>;

export function validateExceptionDraft(draft: ExceptionDraft, todayIso: string): ExceptionErrors {
  const errors: ExceptionErrors = {};
  if (draft.day === '') errors.day = 'Elegí el día.';
  else if (draft.day < todayIso) errors.day = 'No se pueden cargar días que ya pasaron.';
  return draft.kind === 'extra' ? { ...errors, ...validateWindow(draft.window) } : errors;
}

/**
 * A conflict with what is already saved on that day, or null: a closed day cannot also have an
 * extra window, and two extra windows cannot overlap (the database repeats these checks).
 */
export function exceptionConflict(
  draft: ExceptionDraft,
  existing: readonly AvailabilityException[],
): string | null {
  const sameDay = existing.filter((e) => e.day === draft.day);
  if (draft.kind === 'closed') {
    if (sameDay.some((e) => e.kind === 'closed')) return 'Ese día ya está cerrado.';
    if (sameDay.length > 0) return 'Ese día ya tiene una franja extra. Borrala para cerrarlo.';
    return null;
  }
  if (sameDay.some((e) => e.kind === 'closed')) {
    return 'Ese día está cerrado. Borrá el cierre para sumar una franja extra.';
  }
  const taken = sameDay.flatMap((e) => (e.window ? [e.window] : []));
  return overlappingPairs([...taken, draft.window]).length > 0
    ? 'Se pisa con otra franja extra de ese día.'
    : null;
}

/** Today in the business' calendar (Buenos Aires), as "YYYY-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  const wall = toWallClock(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${wall.getFullYear()}-${pad(wall.getMonth() + 1)}-${pad(wall.getDate())}`;
}
