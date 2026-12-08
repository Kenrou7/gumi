import { APP_TIME_ZONE } from '@/config/locale';

/** A calendar entry, independent of any calendar app. Times are absolute instants. */
export type CalendarEvent = {
  /** Stable id, so re-importing the same booking updates it instead of duplicating it. */
  uid: string;
  title: string;
  location: string;
  description?: string;
  start: Date;
  end: Date;
};

/** The minimum a booked class needs to become a calendar entry. */
export type BookedClass = {
  bookingId: string;
  className: string;
  businessName: string;
  businessAddress: string;
  start: Date;
  end: Date;
};

const UID_DOMAIN = 'gumi.app';

export function bookedClassToEvent(booking: BookedClass): CalendarEvent {
  assertValidRange(booking.start, booking.end);
  return {
    uid: `${booking.bookingId}@${UID_DOMAIN}`,
    title: `${booking.className} en ${booking.businessName}`,
    location: booking.businessAddress,
    description: `Turno reservado en ${booking.businessName}.`,
    start: booking.start,
    end: booking.end,
  };
}

export function assertValidRange(start: Date, end: Date): void {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error('Calendar event has an invalid date.');
  }
  if (end.getTime() <= start.getTime()) {
    throw new Error('Calendar event must end after it starts.');
  }
}

/**
 * Formats an instant as an iCalendar/Google UTC timestamp (20261208T220000Z).
 * UTC keeps the instant unambiguous for every calendar app; the app shows it
 * in the user's zone, which for Gumi users is Argentine time.
 */
export function toUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
    .replace(/[-:]/g, '');
}

export function googleCalendarUrl(event: CalendarEvent): string {
  assertValidRange(event.start, event.end);
  const params: [string, string][] = [
    ['action', 'TEMPLATE'],
    ['text', event.title],
    ['dates', `${toUtcStamp(event.start)}/${toUtcStamp(event.end)}`],
    ['location', event.location],
    ['details', event.description ?? ''],
    ['ctz', APP_TIME_ZONE],
  ];
  const query = params
    .filter(([, value]) => value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://calendar.google.com/calendar/render?${query}`;
}
