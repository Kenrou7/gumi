import { assertValidRange, toUtcStamp, type CalendarEvent } from './calendarEvent';

/** RFC 5545 §3.1: content lines should not exceed 75 octets (excluding CRLF). */
const MAX_LINE_OCTETS = 75;
const CRLF = '\r\n';

/** RFC 5545 §3.3.11: TEXT values escape backslash, semicolon, comma and newlines. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

function utf8Length(char: string): number {
  const codePoint = char.codePointAt(0) ?? 0;
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

/**
 * Splits a content line into chunks of at most 75 octets, continuing each
 * extra chunk with a leading space. Never splits a multi-byte character.
 */
export function foldIcsLine(line: string): string {
  const chunks: string[] = [];
  let current = '';
  let currentOctets = 0;
  for (const char of line) {
    const octets = utf8Length(char);
    // Continuation lines spend one octet on the leading space.
    const limit = chunks.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
    if (currentOctets + octets > limit) {
      chunks.push(current);
      current = '';
      currentOctets = 0;
    }
    current += char;
    currentOctets += octets;
  }
  chunks.push(current);
  return chunks.join(`${CRLF} `);
}

/** A display alarm that rings `minutes` before the event starts (RFC 5545 §3.6.6). */
function alarmLines(minutes: number): string[] {
  return [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Recordatorio de tu turno',
    `TRIGGER:-PT${minutes}M`,
    'END:VALARM',
  ];
}

/**
 * Builds a single-event .ics file that Apple Calendar, Outlook and Google can import.
 * With `reminderMinutes` > 0 the event carries an alarm that many minutes before the start.
 */
export function buildIcs(event: CalendarEvent, now: Date, reminderMinutes = 0): string {
  assertValidRange(event.start, event.end);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gumi//Turnos//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.uid)}`,
    `DTSTAMP:${toUtcStamp(now)}`,
    `DTSTART:${toUtcStamp(event.start)}`,
    `DTEND:${toUtcStamp(event.end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    ...(event.description ? [`DESCRIPTION:${escapeIcsText(event.description)}`] : []),
    ...(reminderMinutes > 0 ? alarmLines(reminderMinutes) : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}

/** File name safe for every OS, derived from the event title. */
export function icsFileName(event: CalendarEvent): string {
  const slug = event.title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'turno'}.ics`;
}
