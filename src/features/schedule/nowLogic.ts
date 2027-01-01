import type { WeekStart } from '@/features/calendar/calendarPrefs';

import { addDays, isSameDay, startOfWeek, type CalendarMode } from './calendarLogic';

/**
 * "Now" in the calendar: where the current-time line goes and where the grid opens. Every date
 * here is a wall-clock Date (local fields = Buenos Aires time), like the rest of the calendar.
 */

/** Minutes of the past left above the current time when the calendar opens: context, not history. */
export const NOW_CONTEXT_MINUTES = 45;
/** Margin above the next class when the current time falls outside the grid's hours. */
export const UPCOMING_CONTEXT_MINUTES = 15;
/** Where the grid opens when neither now nor an upcoming class is on screen. */
export const DEFAULT_START_HOUR = 8;

/** The days the grid shows: just `date` on phones, its whole week otherwise. */
export function visibleDays(date: Date, mode: CalendarMode, weekStart: WeekStart): Date[] {
  if (mode === 'day') return [new Date(date.getFullYear(), date.getMonth(), date.getDate())];
  const start = startOfWeek(date, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Whether a wall-clock time falls inside the grid's rows (the last row runs to maxHour:59). */
export function isWithinHours(wall: Date, minHour: number, maxHour: number): boolean {
  const hour = wall.getHours();
  return hour >= minHour && hour <= maxHour;
}

/** The current-time line is drawn only when today is on screen and now is inside the grid. */
export function showsNowLine(
  nowWall: Date,
  days: Date[],
  minHour: number,
  maxHour: number,
): boolean {
  return days.some((day) => isSameDay(day, nowWall)) && isWithinHours(nowWall, minHour, maxHour);
}

function minutesFromTop(wall: Date, minHour: number): number {
  return (wall.getHours() - minHour) * 60 + wall.getMinutes();
}

type ScrollInput = {
  nowWall: Date;
  days: Date[];
  minHour: number;
  maxHour: number;
  /** Wall-clock starts of the classes on screen, in any order. */
  starts: Date[];
};

/**
 * Minutes from the top of the grid to scroll to when it opens. Today on screen: the current time
 * near the top with a bit of the past as context. Now outside the grid's hours: the next class to
 * come. Otherwise (another week, or nothing left today): the usual morning start.
 */
export function initialScrollMinutes({
  nowWall,
  days,
  minHour,
  maxHour,
  starts,
}: ScrollInput): number {
  const fallback = Math.max(0, DEFAULT_START_HOUR - minHour) * 60;
  if (!days.some((day) => isSameDay(day, nowWall))) return fallback;
  if (isWithinHours(nowWall, minHour, maxHour)) {
    return Math.max(0, minutesFromTop(nowWall, minHour) - NOW_CONTEXT_MINUTES);
  }
  const lastDay = days[days.length - 1] ?? nowWall;
  const end = addDays(lastDay, 1);
  const upcoming = starts
    .filter((start) => start >= nowWall && start < end)
    .sort((a, b) => a.getTime() - b.getTime())[0];
  if (!upcoming) return fallback;
  return Math.max(0, minutesFromTop(upcoming, minHour) - UPCOMING_CONTEXT_MINUTES);
}

/** The current-time line, drawn by the calendar as a zero-length "event" in today's column. */
export type NowMarker = { kind: 'now'; title: string; start: Date; end: Date };

/**
 * Adds the now marker to the events, in start order (the widget's overlap layout expects it).
 * It sits 1 ms after the minute: a class starting right now then sorts before it and keeps its
 * place, and a zero-length marker never overlaps a class that hasn't started.
 */
export function withNowMarker<T extends { start: Date }>(
  events: T[],
  nowWall: Date,
): (T | NowMarker)[] {
  const at = new Date(toMinute(nowWall).getTime() + 1);
  const marker: NowMarker = { kind: 'now', title: '', start: at, end: at };
  const index = events.findIndex((event) => event.start > at);
  const cut = index === -1 ? events.length : index;
  return [...events.slice(0, cut), marker, ...events.slice(cut)];
}

export function isNowMarker(item: object): item is NowMarker {
  return 'kind' in item && item.kind === 'now';
}

/** Whether the hour starting at `cell` is over (its end is not after now). */
export function isPastCell(cell: Date, nowWall: Date): boolean {
  return cell.getTime() + 3_600_000 <= nowWall.getTime();
}

/** Whether a whole day is over: it is before today's date. */
export function isPastDay(day: Date, nowWall: Date): boolean {
  return (
    new Date(day.getFullYear(), day.getMonth(), day.getDate()) <
    new Date(nowWall.getFullYear(), nowWall.getMonth(), nowWall.getDate())
  );
}

/** Milliseconds until the next whole minute, so the line moves exactly when the clock does. */
export function msUntilNextMinute(instant: Date): number {
  return 60_000 - (instant.getTime() % 60_000);
}

/** Wall-clock now truncated to the minute: what the line's label shows. */
export function toMinute(wall: Date): Date {
  return new Date(
    wall.getFullYear(),
    wall.getMonth(),
    wall.getDate(),
    wall.getHours(),
    wall.getMinutes(),
  );
}
