/** Hour shown first in the picker (working hours); the grid still lists all 24. */
export const FIRST_VISIBLE_HOUR = 6;
export const MINUTE_STEPS = [0, 15, 30, 45] as const;
export const FINE_MINUTE_STEPS = Array.from({ length: 12 }, (_, i) => i * 5);

const pad = (n: number) => String(n).padStart(2, '0');

/** The 24 hours, starting at `FIRST_VISIBLE_HOUR` and wrapping past midnight. */
export function hoursInOrder(): number[] {
  return Array.from({ length: 24 }, (_, i) => (FIRST_VISIBLE_HOUR + i) % 24);
}

/**
 * What is typed → "HH:MM" as it is written: "1530", "15.30" and "15:30" all give "15:30".
 * It does not validate the range (the form does); it keeps the digits and puts the colon.
 */
export function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  // "930" → "09:30": an hour that cannot take two digits gets its zero.
  const needsZero = digits.length === 3 && Number(digits.slice(0, 2)) > 23;
  const spaced = needsZero ? `0${digits}` : digits;
  return spaced.length <= 2 ? spaced : `${spaced.slice(0, 2)}:${spaced.slice(2)}`;
}

export type TimeParts = { hour: number; minute: number };

export function parseTime(value: string): TimeParts | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? { hour, minute } : null;
}

export function joinTime(hour: number, minute: number): string {
  return `${pad(hour)}:${pad(minute)}`;
}

/** "15:30" → "15 y 30"; "09:00" → "9 en punto". For the screen reader. */
export function spokenTime(value: string): string {
  const parts = parseTime(value);
  if (!parts) return 'Sin hora';
  return parts.minute === 0 ? `${parts.hour} en punto` : `${parts.hour} y ${pad(parts.minute)}`;
}
