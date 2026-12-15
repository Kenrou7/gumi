import type { MyBooking } from '@/features/myBookings/bookingsLogic';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import type { CalendarSession } from '@/features/schedule/calendarLogic';

/** Which classes the Agenda shows: all, the ones I give, or the ones I take. */
export type AgendaFilter = 'all' | 'give' | 'take';

export const AGENDA_FILTER_OPTIONS: { value: AgendaFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'give', label: 'Doy' },
  { value: 'take', label: 'Tomo' },
];

/** The booking as an agenda entry, or null when it holds no spot (cancelled, attended…). */
export function bookingToTakenSession(
  booking: MyBooking,
  business: Pick<MyBusiness, 'slug' | 'name'>,
): CalendarSession | null {
  if (booking.sessionCancelled) return null;
  if (booking.status !== 'pending' && booking.status !== 'confirmed') return null;
  return {
    id: booking.sessionId,
    templateId: null,
    title: booking.title,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    // The student never learns how full a class is or who goes: only their own spot.
    capacity: 0,
    booked: 0,
    attendees: [],
    status: 'scheduled',
    rescheduled: false,
    taken: {
      status: booking.status,
      businessName: booking.businessName || business.name,
      businessSlug: business.slug,
    },
  };
}

/** Classes starting inside [from, to). */
export function inRange(sessions: CalendarSession[], from: Date, to: Date): CalendarSession[] {
  return sessions.filter((s) => {
    const start = new Date(s.startsAt).getTime();
    return start >= from.getTime() && start < to.getTime();
  });
}

/** The filter shows up only when the account both gives and takes classes. */
export function showsFilter(hasGiven: boolean, hasTaken: boolean): boolean {
  return hasGiven && hasTaken;
}

export function applyAgendaFilter(
  sessions: CalendarSession[],
  filter: AgendaFilter,
): CalendarSession[] {
  if (filter === 'all') return sessions;
  return sessions.filter((s) => (filter === 'take') === (s.taken !== undefined));
}

/** Given and taken classes in start order. */
export function mergeAgenda(given: CalendarSession[], taken: CalendarSession[]): CalendarSession[] {
  return [...given, ...taken].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export type ReserveTarget =
  | { kind: 'explore' }
  | { kind: 'business'; slug: string }
  | { kind: 'choose'; businesses: Pick<MyBusiness, 'slug' | 'name'>[] };

/** Where "Reservar clase" goes: straight to the only shop, a picker for several, or Comercios. */
export function reserveTarget(businesses: Pick<MyBusiness, 'slug' | 'name'>[]): ReserveTarget {
  if (businesses.length === 0) return { kind: 'explore' };
  const [only] = businesses;
  if (businesses.length === 1 && only) return { kind: 'business', slug: only.slug };
  return { kind: 'choose', businesses };
}

/** "Te quedan 3 créditos en Estudio Gumi"; says it plainly when there are none. */
export function creditsSummaryText(business: Pick<MyBusiness, 'name' | 'credits'>): string {
  if (business.credits <= 0) return `No te quedan créditos en ${business.name}`;
  const one = business.credits === 1;
  return `${one ? 'Te queda' : 'Te quedan'} ${business.credits} ${one ? 'crédito' : 'créditos'} en ${business.name}`;
}
