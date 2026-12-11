import { APP_TIME_ZONE } from '@/config/locale';

import { normalizeTime } from './scheduleLogic';

/**
 * The calendar widget works with device-local `Date`s. To show Buenos Aires time whatever the
 * device zone is, instants are converted to a "wall-clock" Date (local fields = Buenos Aires
 * fields) on the way in, and back on the way out.
 */

export type Attendee = {
  fullName: string;
  status: 'pending' | 'confirmed' | 'attended' | 'no_show';
};

export type CalendarSession = {
  id: string;
  templateId: string | null;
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

/** Monday 00:00 of the week containing `wall` (weeks run Monday to Sunday). */
export function startOfWeek(wall: Date): Date {
  const daysSinceMonday = (wall.getDay() + 6) % 7;
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate() - daysSinceMonday);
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
export function visibleRange(wall: Date): { from: Date; to: Date } {
  const start = startOfWeek(wall);
  return { from: fromWallClock(start), to: fromWallClock(addDays(start, 7)) };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Semana del 14 al 20 de dic" / "Lunes 14 de diciembre". */
export function rangeLabel(wall: Date, mode: CalendarMode): string {
  if (mode === 'day') {
    // Algunas versiones de ICU agregan una coma tras el día de la semana.
    const text = new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(wall);
    return capitalize(text.replace(',', ''));
  }
  const start = startOfWeek(wall);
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

/** "Ana Pérez" → "AP"; one-word names give one letter. */
export function initialsOf(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

const PREVIEW_MAX = 3;

/** First attendees' initials ("AP · BG") plus "+N" for the rest; empty when nobody is booked. */
export function attendeesPreview(attendees: Attendee[], max = PREVIEW_MAX): string {
  const shown = attendees.slice(0, max).map((a) => initialsOf(a.fullName));
  const extra = attendees.length - shown.length;
  return [...shown, ...(extra > 0 ? [`+${extra}`] : [])].join(' · ');
}

/** The first scheduled class that hasn't ended (sessions come in start order). */
export function nextSessionToday(
  sessions: CalendarSession[],
  now: Date,
): CalendarSession | undefined {
  return sessions.find((s) => s.status === 'scheduled' && new Date(s.endsAt) > now);
}

/** Text shown on each class; occupancy never relies on colour alone. */
export function occupancyLabel(session: CalendarSession): string {
  if (session.status === 'cancelled') return 'Cancelada';
  return `${session.booked}/${session.capacity}`;
}

export type OccupancyLevel = 'available' | 'fillingUp' | 'full';

/**
 * How booked a class is, for its colour: up to half the spots taken stays "available", more
 * than half is "fillingUp" and no spots left is "full". Exactly half counts as available
 * because half the class is still free.
 */
export function occupancyLevel(
  session: Pick<CalendarSession, 'booked' | 'capacity'>,
): OccupancyLevel {
  if (session.capacity <= 0 || session.booked >= session.capacity) return 'full';
  return session.booked / session.capacity > 0.5 ? 'fillingUp' : 'available';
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
  const state =
    session.status === 'cancelled'
      ? 'cancelada'
      : `${session.booked} reservados de ${session.capacity} lugares`;
  const active = session.status !== 'cancelled';
  const full = active && session.booked >= session.capacity;
  const moved = session.rescheduled && active ? ' ↻ Cambió de horario' : '';
  // Starts with exactly what the block shows ("Yoga 18:30 · 3/8"), so the spoken name contains
  // the visible text (WCAG 2.5.3 label in name) and voice-control users can say what they read.
  const preview = active ? attendeesPreview(session.attendees) : '';
  const shown = `${session.title} ${time} · ${occupancyLabel(session)}${full ? ' · Completa' : ''}${moved}${preview ? ` ${preview}` : ''}`;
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
