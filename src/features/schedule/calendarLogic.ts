import { APP_TIME_ZONE } from '@/config/locale';

import { DEFAULT_WEEK_START, type WeekStart } from '@/features/calendar/calendarPrefs';

import { normalizeTime } from './scheduleLogic';

/**
 * The calendar widget works with device-local `Date`s. To show Buenos Aires time whatever the
 * device zone is, instants are converted to a "wall-clock" Date (local fields = Buenos Aires
 * fields) on the way in, and back on the way out.
 */

export type Attendee = {
  fullName: string;
  status: 'pending' | 'confirmed' | 'attended' | 'no_show';
  /** Places the booking takes (2 for a couple pack). */
  seats: number;
  companionName: string | null;
};

/** A class the account takes (books as a student) rather than gives. */
export type TakenInfo = {
  status: 'pending' | 'confirmed';
  businessName: string;
  businessSlug: string;
};

export type CalendarSession = {
  id: string;
  templateId: string | null;
  /** The word of this class (clase, sesión…); absent on classes the account only takes. */
  activityId?: string;
  title: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  booked: number;
  /** Everyone booked, in booking order. */
  attendees: Attendee[];
  status: 'scheduled' | 'cancelled';
  /** Moved or changed on its own: no longer matches the recurring schedule. */
  rescheduled: boolean;
  /** Set only on classes the account takes; those never carry attendees or counts. */
  taken?: TakenInfo;
};

export type CalendarEvent = {
  title: string;
  start: Date;
  end: Date;
  session: CalendarSession;
};

const PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function appZoneFields(instant: Date): number[] {
  const parts = Object.fromEntries(PARTS.formatToParts(instant).map((p) => [p.type, p.value]));
  return [parts.year, parts.month, parts.day, parts.hour, parts.minute, parts.second].map(Number);
}

/** Instant → Date whose local fields read as Buenos Aires time. */
export function toWallClock(instant: Date): Date {
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0] = appZoneFields(instant);
  return new Date(year, month - 1, day, hour, minute, second);
}

/** Wall-clock Date (local fields = Buenos Aires time) → the real instant. */
export function fromWallClock(wall: Date): Date {
  const asUtc = Date.UTC(
    wall.getFullYear(),
    wall.getMonth(),
    wall.getDate(),
    wall.getHours(),
    wall.getMinutes(),
    wall.getSeconds(),
  );
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0] = appZoneFields(
    new Date(asUtc),
  );
  const shown = Date.UTC(year, month - 1, day, hour, minute, second);
  return new Date(asUtc - (shown - asUtc));
}

export function toCalendarEvent(session: CalendarSession): CalendarEvent {
  return {
    title: session.title,
    start: toWallClock(new Date(session.startsAt)),
    end: toWallClock(new Date(session.endsAt)),
    session,
  };
}

/** 00:00 of the first day of the week containing `wall` (Monday by default, or Sunday). */
export function startOfWeek(wall: Date, weekStart: WeekStart = DEFAULT_WEEK_START): Date {
  const daysSinceStart = (wall.getDay() - weekStart + 7) % 7;
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate() - daysSinceStart);
}

export function addDays(wall: Date, days: number): Date {
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate() + days);
}

export type CalendarMode = 'day' | 'week';

/** Phones get one day at a time; wider windows get the whole week. */
export const WEEK_MODE_MIN_WIDTH = 720;

export function modeForWidth(width: number): CalendarMode {
  return width >= WEEK_MODE_MIN_WIDTH ? 'week' : 'day';
}

/** Arrow step: a day on narrow screens, a week otherwise. */
export function shiftDate(wall: Date, mode: CalendarMode, direction: 1 | -1): Date {
  return addDays(wall, direction * (mode === 'week' ? 7 : 1));
}

/** Instants [from, to) covering what the calendar shows around `wall`; the full week either way. */
export function visibleRange(
  wall: Date,
  weekStart: WeekStart = DEFAULT_WEEK_START,
): { from: Date; to: Date } {
  const start = startOfWeek(wall, weekStart);
  return { from: fromWallClock(start), to: fromWallClock(addDays(start, 7)) };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Semana del 14 al 20 de dic" / "Lunes 14 de diciembre". */
export function rangeLabel(
  wall: Date,
  mode: CalendarMode,
  weekStart: WeekStart = DEFAULT_WEEK_START,
): string {
  if (mode === 'day') {
    // Algunas versiones de ICU agregan una coma tras el día de la semana.
    const text = new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(wall);
    return capitalize(text.replace(',', ''));
  }
  const start = startOfWeek(wall, weekStart);
  const end = addDays(start, 6);
  const month = new Intl.DateTimeFormat('es-AR', { month: 'short' });
  const startMonth = month.format(start).replace('.', '');
  const endMonth = month.format(end).replace('.', '');
  return startMonth === endMonth
    ? `Semana del ${start.getDate()} al ${end.getDate()} de ${endMonth}`
    : `Semana del ${start.getDate()} de ${startMonth} al ${end.getDate()} de ${endMonth}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const DEFAULT_MIN_HOUR = 6;
const DEFAULT_MAX_HOUR = 23;

/** Visible hours: 6 to 23 by default, widened so no class falls outside the grid. */
export function hourBounds(events: CalendarEvent[]): { minHour: number; maxHour: number } {
  let minHour = DEFAULT_MIN_HOUR;
  let maxHour = DEFAULT_MAX_HOUR;
  for (const { start, end } of events) {
    minHour = Math.min(minHour, start.getHours());
    // A class ending past midnight is clipped to the end of its starting day.
    const endsSameDay = isSameDay(start, end);
    maxHour = endsSameDay ? Math.max(maxHour, end.getHours()) : 23;
  }
  return { minHour, maxHour: Math.min(maxHour, 23) };
}

/** The first scheduled class that hasn't ended (sessions come in start order). */
export function nextSessionToday(
  sessions: CalendarSession[],
  now: Date,
): CalendarSession | undefined {
  return sessions.find((s) => s.status === 'scheduled' && new Date(s.endsAt) > now);
}

/** "Vas" / "Pendiente": the text that tells a class you take apart from one you give. */
export function takenStatusLabel(taken: Pick<TakenInfo, 'status'>): string {
  return taken.status === 'confirmed' ? 'Vas' : 'Pendiente';
}

/** Text shown on each class; occupancy never relies on colour alone. */
export function occupancyLabel(session: CalendarSession): string {
  if (session.taken) return takenStatusLabel(session.taken);
  if (session.status === 'cancelled') return 'Cancelada';
  return `${session.booked}/${session.capacity}`;
}

/**
 * Share of the spots taken, from 0 to 1, for the block's fill bar. A class with no capacity
 * reads as full; overbooked is capped at full; the rest is exact (3 of 9 is a third).
 */
export function occupiedFraction(session: Pick<CalendarSession, 'booked' | 'capacity'>): number {
  if (session.capacity <= 0) return 1;
  return Math.min(1, Math.max(0, session.booked / session.capacity));
}

/** The fill as a whole percentage (width of the occupied part of the bar). */
export function occupiedPercent(session: Pick<CalendarSession, 'booked' | 'capacity'>): number {
  return Math.round(occupiedFraction(session) * 100);
}

/** "18:30" from a wall-clock date. */
export function formatClock(wall: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(wall.getHours())}:${pad(wall.getMinutes())}`;
}

/** Screen-reader description of a class block. */
export function eventAccessibilityLabel(event: CalendarEvent): string {
  const { session } = event;
  const time = formatClock(event.start);
  const day = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric' }).format(
    event.start,
  );
  if (session.taken) {
    const verb =
      session.taken.status === 'confirmed' ? 'Vas a esta clase' : 'Tu lugar está pendiente';
    return `${session.title} ${time} · ${takenStatusLabel(session.taken)}. ${verb}, ${day} a las ${time}, en ${session.taken.businessName}`;
  }
  const state =
    session.status === 'cancelled'
      ? 'cancelada'
      : `${session.booked} reservados de ${session.capacity} lugares`;
  const active = session.status !== 'cancelled';
  const full = active && session.booked >= session.capacity;
  const moved = session.rescheduled && active ? ' ↻ Cambió de horario' : '';
  // Starts with exactly what the block shows ("Alfarería 18:30 · 3/8"), so the spoken name contains
  // the visible text (WCAG 2.5.3 label in name) and voice-control users can say what they read.
  const shown = `${session.title} ${time} · ${occupancyLabel(session)}${full ? ' · Completa' : ''}${moved}`;
  const names =
    active && session.attendees.length > 0
      ? `. Van: ${session.attendees.map((a) => a.fullName).join(', ')}`
      : '';
  return `${shown}. ${day} a las ${time}, ${state}${names}`;
}

/** Tapping an empty hour: weekday (0 = Sunday) and "HH:00" for the new-slot form. */
export function cellToSlotDefaults(wall: Date): { weekday: number; startTime: string } {
  const startTime = normalizeTime(
    `${wall.getHours()}:${String(wall.getMinutes()).padStart(2, '0')}`,
  );
  return { weekday: wall.getDay(), startTime: startTime ?? '' };
}
