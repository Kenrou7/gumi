import { APP_TIME_ZONE } from '@/config/locale';
import type { CalendarSession } from '@/features/schedule/calendarLogic';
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

/** At or below this many free spots the row says so; above it, "there is room" is obvious. */
export const FEW_SPOTS = 3;

/** The row's tag, only for exceptions: few spots, full, cancelled, mine or past. Null = just book. */
export function rowBadge(
  session: PublicSession,
  now: Date,
): { status: BookingStatus; label?: string } | null {
  const status = sessionStatus(session, now);
  if (status !== 'open') return { status };
  if (session.spotsLeft <= FEW_SPOTS) return { status: 'full', label: spotsLabel(session) };
  return null;
}

export function spotsLabel(session: PublicSession): string {
  if (session.spotsLeft <= 0) return 'Sin lugares';
  return session.spotsLeft === 1 ? 'Queda 1 lugar' : `Quedan ${session.spotsLeft} lugares`;
}

const timeFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** A bookable class as the calendar draws it (the student never sees who else is going). */
export function toCalendarSession(
  session: PublicSession,
  business?: { name: string; slug: string },
): CalendarSession {
  return {
    id: session.id,
    templateId: null,
    title: session.title,
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    capacity: session.capacity,
    booked: Math.max(0, session.capacity - session.spotsLeft),
    attendees: [],
    status: session.cancelled ? 'cancelled' : 'scheduled',
    rescheduled: false,
    // My own booking is drawn as "taken" so it never looks like a free slot in the grid.
    taken:
      session.myBooking && business
        ? { status: session.myBooking, businessName: business.name, businessSlug: business.slug }
        : undefined,
  };
}

/** The list view leaves out what I already booked (it is shown above as my upcoming bookings). */
export function withoutMyBookings(sessions: PublicSession[]): PublicSession[] {
  return sessions.filter((s) => s.myBooking === null);
}

/** "18:00 – 19:00" in Buenos Aires time. */
export function timeRange(session: PublicSession): string {
  const start = timeFormat.format(new Date(session.startsAt));
  const end = timeFormat.format(new Date(session.endsAt));
  return `${start} – ${end}`;
}
