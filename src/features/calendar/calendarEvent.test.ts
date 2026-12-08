import { bookedClassToEvent, googleCalendarUrl, toUtcStamp } from './calendarEvent';

const EVENT = bookedClassToEvent({
  bookingId: 'b-1',
  className: 'Funcional',
  businessName: 'Gym & Co',
  businessAddress: 'Calle 7 Nº 850, La Plata',
  start: new Date('2026-12-15T08:30:00-03:00'),
  end: new Date('2026-12-15T09:30:00-03:00'),
});

describe('toUtcStamp', () => {
  it('drops separators and milliseconds', () => {
    expect(toUtcStamp(new Date('2026-01-02T03:04:05.678Z'))).toBe('20260102T030405Z');
  });
});

describe('googleCalendarUrl', () => {
  const url = new URL(googleCalendarUrl(EVENT));

  it('points at the Google Calendar event template', () => {
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
  });

  it('sends the class time as UTC and pins the Argentine zone', () => {
    expect(url.searchParams.get('dates')).toBe('20261215T113000Z/20261215T123000Z');
    expect(url.searchParams.get('ctz')).toBe('America/Argentina/Buenos_Aires');
  });

  it('carries title, address and details, safely encoded', () => {
    expect(url.searchParams.get('text')).toBe('Funcional en Gym & Co');
    expect(url.searchParams.get('location')).toBe('Calle 7 Nº 850, La Plata');
    expect(url.searchParams.get('details')).toBe('Turno reservado en Gym & Co.');
  });

  it('skips empty details', () => {
    const plain = new URL(googleCalendarUrl({ ...EVENT, description: undefined }));
    expect(plain.searchParams.has('details')).toBe(false);
  });
});
