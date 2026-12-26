/** "90" → "1 h 30 min", "60" → "1 h", "45" → "45 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const QUICK_DURATIONS = [15, 30, 45, 60, 75, 90, 120] as const;
export const QUICK_PREP_MINUTES = [0, 5, 10, 15, 20, 30] as const;

/** Total minutes of the stored text ("" or junk → null). */
export function parseMinutes(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  return Number(value);
}

/** Hours and minutes boxes → the stored text of minutes; both empty → "". */
export function minutesFromParts(hours: string, minutes: string): string {
  const h = hours.replace(/\D/g, '');
  const m = minutes.replace(/\D/g, '');
  if (h === '' && m === '') return '';
  return String(Number(h || 0) * 60 + Number(m || 0));
}

/** The stored text of minutes → the two boxes ("" → both empty). */
export function partsFromMinutes(value: string): { hours: string; minutes: string } {
  const total = parseMinutes(value);
  if (total === null) return { hours: '', minutes: '' };
  return { hours: String(Math.floor(total / 60)), minutes: String(total % 60) };
}

/** Whether the stored text is one of the quick options (otherwise "Otra" is on). */
export function isQuickOption(value: string, options: readonly number[]): boolean {
  const total = parseMinutes(value);
  return total !== null && options.includes(total);
}
