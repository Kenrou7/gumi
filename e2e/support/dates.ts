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
