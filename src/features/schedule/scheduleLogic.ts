import { APP_TIME_ZONE } from '@/config/locale';

export const CAPACITY_MAX = 500;
export const DURATION_MAX = 480;
export const TITLE_MAX = 60;

/** Week shown Monday-first; `value` is the database weekday (0 = Sunday). */
export const WEEKDAYS = [
  { value: 1, label: 'Lunes', short: 'Lun' },
  { value: 2, label: 'Martes', short: 'Mar' },
  { value: 3, label: 'Miércoles', short: 'Mié' },
  { value: 4, label: 'Jueves', short: 'Jue' },
  { value: 5, label: 'Viernes', short: 'Vie' },
  { value: 6, label: 'Sábado', short: 'Sáb' },
  { value: 0, label: 'Domingo', short: 'Dom' },
] as const;

export type SlotDraft = {
  title: string;
  weekday: number;
  startTime: string; // "HH:MM"
  durationMinutes: string;
  /** Empty = use the business default capacity. */
  capacity: string;
};
export type SlotErrors = Partial<
  Record<'title' | 'startTime' | 'durationMinutes' | 'capacity', string>
>;

const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

// The title is only a placeholder: SlotForm replaces it with the shop's word before showing it.
export const EMPTY_SLOT: SlotDraft = {
  title: 'Clase',
  weekday: 1,
  startTime: '',
  durationMinutes: '60',
  capacity: '',
};

/** "9:05" and "09:05" are accepted and normalised to "09:05"; "9:5" is rejected. */
export function normalizeTime(raw: string): string | null {
  const match = TIME_PATTERN.exec(raw.trim());
  if (!match) return null;
  const [, hours = '', minutes = ''] = match;
  return `${hours.padStart(2, '0')}:${minutes}`;
}

function parsePositiveInt(raw: string): number | null {
  return /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : null;
}

export function validateSlot(draft: SlotDraft): SlotErrors {
  const errors: SlotErrors = {};
  const title = draft.title.trim();
  if (title.length === 0) errors.title = 'Poné un nombre para el horario.';
  else if (title.length > TITLE_MAX) errors.title = `Máximo ${TITLE_MAX} caracteres.`;
  if (normalizeTime(draft.startTime) === null) errors.startTime = 'Usá el formato 18:30.';
  const duration = parsePositiveInt(draft.durationMinutes);
  if (duration === null || duration < 1 || duration > DURATION_MAX) {
    errors.durationMinutes = `Entre 1 y ${DURATION_MAX} minutos.`;
  }
  if (draft.capacity.trim() !== '') {
    const capacity = parsePositiveInt(draft.capacity);
    if (capacity === null || capacity < 1 || capacity > CAPACITY_MAX) {
      errors.capacity = `Entre 1 y ${CAPACITY_MAX} lugares.`;
    }
  }
  return errors;
}

export function validateDefaultCapacity(raw: string): string | undefined {
  const value = parsePositiveInt(raw);
  return value !== null && value >= 1 && value <= CAPACITY_MAX
    ? undefined
    : `Entre 1 y ${CAPACITY_MAX} lugares.`;
}

export type Slot = {
  id: string;
  title: string;
  weekday: number;
  startTime: string; // "HH:MM"
  durationMinutes: number;
  capacity: number | null;
  /** The word of what is booked here ("clase", "turno"…), see `activity`. */
  activityId: string;
};

/** "18:00" + 90 → "19:30". Wraps past midnight. */
export function endTime(startTime: string, durationMinutes: number): string {
  const [hours = 0, minutes = 0] = startTime.split(':').map(Number);
  const total = (hours * 60 + minutes + durationMinutes) % (24 * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Slots grouped by weekday (Monday first), each group sorted by start time. Empty days are skipped. */
export function groupByWeekday(
  slots: Slot[],
): { weekday: (typeof WEEKDAYS)[number]; slots: Slot[] }[] {
  return WEEKDAYS.map((weekday) => ({
    weekday,
    slots: slots
      .filter((slot) => slot.weekday === weekday.value)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  })).filter((group) => group.slots.length > 0);
}

/** "lun 14 dic · 18:00" in Buenos Aires time, whatever the device zone is. */
export function formatSessionStart(isoStart: string): string {
  const date = new Date(isoStart);
  const day = new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
  const time = new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${day.replace(/\./g, '')} ${time}`;
}

export function slotToDraft(slot: Slot): SlotDraft {
  return {
    title: slot.title,
    weekday: slot.weekday,
    startTime: slot.startTime,
    durationMinutes: String(slot.durationMinutes),
    capacity: slot.capacity === null ? '' : String(slot.capacity),
  };
}

/**
 * The agenda counts ("2 reservados de 8") are loaded with the week; the roster is loaded fresh when
 * a class opens. If they disagree the agenda is the stale one (someone booked or cancelled since),
 * so it must reload to keep the count and the list matching.
 */
export function agendaCountIsStale(agendaBooked: number, rosterLength: number): boolean {
  return agendaBooked !== rosterLength;
}
