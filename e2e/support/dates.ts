const WEEKDAY_LABELS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const APP_TIME_ZONE = 'America/Argentina/Buenos_Aires';

/** Weekday and day of month of the day `days` from now, as class labels read ("martes 29"). */
export function dayLabelInDays(days: number): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
  }).format(new Date(Date.now() + days * 24 * 3600 * 1000));
}

/** "DD/MM/AAAA" of the day `days` from now in Buenos Aires, as date fields are typed. */
export function dateFieldInDays(days: number): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.now() + days * 24 * 3600 * 1000));
}

/** "26 de diciembre de 2026": the accessible name of a day in the date picker. */
export function spokenDayInDays(days: number): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.now() + days * 24 * 3600 * 1000));
}

/** Spanish weekday name (as the schedule form shows it) of the day `days` from now in Buenos Aires. */
export function weekdayLabelInDays(days: number): string {
  const target = new Date(Date.now() + days * 24 * 3600 * 1000);
  const english = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    weekday: 'long',
  }).format(target);
  const index = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ].indexOf(english);
  const label = WEEKDAY_LABELS[index];
  if (!label) throw new Error(`Unknown weekday: ${english}`);
  return label;
}
