import { APP_TIME_ZONE } from '@/config/locale';
import type { BookingStatus } from '@/ui/status';

export type PublicSession = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  spotsLeft: number;
  cancelled: boolean;
  /** Who teaches it (display name only). */
  instructorName: string;
  instructorAvatarPath: string | null;
  /** My live booking on this class, if any. */
  myBooking: 'pending' | 'confirmed' | null;
};

/** What a person sees on a class, in priority order: cancelled, mine, past, full, open. */
export function sessionStatus(session: PublicSession, now: Date): BookingStatus {
  if (session.cancelled) return 'cancelled';
  if (session.myBooking) return session.myBooking;
  if (new Date(session.startsAt) <= now) return 'past';
  if (session.spotsLeft <= 0) return 'full';
  return 'open';
}

/** Only an open class can be booked from the list. */
export function canBook(status: BookingStatus): boolean {
  return status === 'open';
}

export function spotsLabel(session: PublicSession): string {
  if (session.spotsLeft <= 0) return 'Sin lugares';
  return session.spotsLeft === 1 ? 'Queda 1 lugar' : `Quedan ${session.spotsLeft} lugares`;
}

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const dayHeadingFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const timeFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export type DayGroup = { key: string; heading: string; sessions: PublicSession[] };

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Sessions grouped by Buenos Aires calendar day, in time order ("Lunes 14 de diciembre"). */
export function groupByDay(sessions: PublicSession[]): DayGroup[] {
  const sorted = [...sessions].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups = new Map<string, DayGroup>();
  for (const session of sorted) {
    const date = new Date(session.startsAt);
    const key = dayKeyFormat.format(date);
    const group = groups.get(key) ?? {
      key,
      // Some ICU versions add a comma after the weekday ("lunes, 14 de …"); drop it for one look.
      heading: capitalize(dayHeadingFormat.format(date).replace(',', '')),
      sessions: [],
    };
    group.sessions.push(session);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** "18:00 – 19:00" in Buenos Aires time. */
export function timeRange(session: PublicSession): string {
  const start = timeFormat.format(new Date(session.startsAt));
  const end = timeFormat.format(new Date(session.endsAt));
  return `${start} – ${end}`;
}
