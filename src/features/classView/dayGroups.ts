import { APP_TIME_ZONE } from '@/config/locale';

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const longHeadingFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const shortHeadingFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
});

const DAY_MS = 86_400_000;

export type DayGroup<T> = { key: string; heading: string; sessions: T[] };

/** Some ICU versions add a comma after the weekday ("lunes, 14 de …"); drop it for one look. */
function clean(text: string): string {
  const plain = text.replace(',', '');
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

/**
 * Heading of a Buenos Aires day. Without `now`: "Lunes 14 de diciembre". With `now`: "Hoy",
 * "Mañana" or "Jueves 17" (Argentina has no DST, so tomorrow is exactly 24 h ahead).
 */
export function dayHeading(instant: Date, now?: Date): string {
  if (now) {
    const key = dayKeyFormat.format(instant);
    if (key === dayKeyFormat.format(now)) return 'Hoy';
    if (key === dayKeyFormat.format(new Date(now.getTime() + DAY_MS))) return 'Mañana';
    return clean(shortHeadingFormat.format(instant));
  }
  return clean(longHeadingFormat.format(instant));
}

/** Items grouped by Buenos Aires calendar day, in time order. */
export function groupByDay<T extends { startsAt: string }>(items: T[], now?: Date): DayGroup<T>[] {
  const sorted = [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups = new Map<string, DayGroup<T>>();
  for (const item of sorted) {
    const date = new Date(item.startsAt);
    const key = dayKeyFormat.format(date);
    const group = groups.get(key) ?? { key, heading: dayHeading(date, now), sessions: [] };
    group.sessions.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}
