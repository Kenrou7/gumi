import { bookedClassToEvent, type BookedClass, type CalendarEvent } from './calendarEvent';
import { buildIcs, escapeIcsText, foldIcsLine, icsFileName } from './ics';

const NOW = new Date('2026-12-08T15:30:00Z');

const BOOKING: BookedClass = {
  bookingId: 'b-123',
  className: 'Yoga suave',
  businessName: 'Estudio Sol',
  businessAddress: 'Av. Corrientes 1234, CABA',
  start: new Date('2026-12-15T19:00:00-03:00'),
  end: new Date('2026-12-15T20:00:00-03:00'),
};

function linesOf(ics: string): string[] {
  return ics.split('\r\n');
}

function octets(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Undoes RFC 5545 folding so assertions can read whole properties. */
function unfold(ics: string): string {
  return ics.replace(/\r\n /g, '');
}

describe('buildIcs reminder', () => {
  const event = bookedClassToEvent(BOOKING);
  it('adds no alarm by default', () => {
    expect(buildIcs(event, NOW)).not.toContain('VALARM');
  });
  it('adds an alarm the chosen minutes before the start, inside the event', () => {
    const lines = linesOf(buildIcs(event, NOW, 180));
    expect(lines).toContain('TRIGGER:-PT180M');
    expect(lines.indexOf('BEGIN:VALARM')).toBeGreaterThan(lines.indexOf('BEGIN:VEVENT'));
    expect(lines.indexOf('END:VALARM')).toBeLessThan(lines.indexOf('END:VEVENT'));
  });
});

describe('buildIcs', () => {
  const ics = buildIcs(bookedClassToEvent(BOOKING), NOW);

  it('wraps a single event in a calendar with CRLF line endings', () => {
    const lines = linesOf(ics);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(lines.at(-1)).toBe('');
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  it('stores Argentine class time as the matching UTC instant', () => {
    // 19 h in Buenos Aires (UTC-3, no DST) is 22 h UTC.
    expect(linesOf(ics)).toContain('DTSTART:20261215T220000Z');
    expect(linesOf(ics)).toContain('DTEND:20261215T230000Z');
    expect(linesOf(ics)).toContain('DTSTAMP:20261208T153000Z');
  });

  it('includes the business name, class and escaped address', () => {
    const lines = linesOf(unfold(ics));
    expect(lines).toContain('SUMMARY:Yoga suave en Estudio Sol');
    expect(lines).toContain('LOCATION:Av. Corrientes 1234\\, CABA');
    expect(lines).toContain('DESCRIPTION:Turno reservado en Estudio Sol.');
  });

  it('uses the booking id as a stable UID', () => {
    expect(linesOf(ics)).toContain('UID:b-123@gumi.app');
  });

  it('omits the description when there is none', () => {
    const event: CalendarEvent = { ...bookedClassToEvent(BOOKING), description: undefined };
    expect(buildIcs(event, NOW)).not.toContain('DESCRIPTION');
  });

  it('keeps every line within 75 octets', () => {
    const longAddress = 'Pasaje Ñandú 123, piso 4.º, depto “B”, '.repeat(5);
    const output = buildIcs(bookedClassToEvent({ ...BOOKING, businessAddress: longAddress }), NOW);
    for (const line of linesOf(output)) {
      expect(octets(line)).toBeLessThanOrEqual(75);
    }
    expect(unfold(output)).toContain(`LOCATION:${escapeIcsText(longAddress)}`);
  });

  it('rejects events that end before they start', () => {
    const event = { ...bookedClassToEvent(BOOKING), end: BOOKING.start };
    expect(() => buildIcs(event, NOW)).toThrow('end after it starts');
  });

  it('rejects invalid dates', () => {
    expect(() => bookedClassToEvent({ ...BOOKING, start: new Date('nope') })).toThrow(
      'invalid date',
    );
  });
});

describe('escapeIcsText', () => {
  it('escapes backslashes, separators and newlines', () => {
    expect(escapeIcsText('a\\b;c,d\ne\r\nf')).toBe('a\\\\b\\;c\\,d\\ne\\nf');
  });
});

describe('foldIcsLine', () => {
  it('leaves short lines alone', () => {
    expect(foldIcsLine('SUMMARY:Yoga')).toBe('SUMMARY:Yoga');
  });

  it('never splits a multi-byte character', () => {
    const folded = foldIcsLine(`X:${'ñ'.repeat(80)}`);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    expect(folded.replace(/\r\n /g, '')).toBe(`X:${'ñ'.repeat(80)}`);
    for (const part of parts) {
      expect(octets(part)).toBeLessThanOrEqual(75);
    }
  });

  it('keeps 4-byte characters like emoji whole', () => {
    const line = `SUMMARY:${'🧘'.repeat(30)}`;
    const folded = foldIcsLine(line);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
    for (const part of parts) {
      expect(octets(part)).toBeLessThanOrEqual(75);
      expect(part).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    }
  });
});

describe('icsFileName', () => {
  it('builds an ASCII slug from the title', () => {
    expect(icsFileName(bookedClassToEvent({ ...BOOKING, className: 'Pilates Reformer ñ' }))).toBe(
      'pilates-reformer-n-en-estudio-sol.ics',
    );
  });

  it('falls back when the title has no usable characters', () => {
    expect(icsFileName({ ...bookedClassToEvent(BOOKING), title: '¡¿?!' })).toBe('turno.ics');
  });
});
