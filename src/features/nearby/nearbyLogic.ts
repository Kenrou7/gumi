import type { Coordinates } from '@/features/business/locationLogic';

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight-line distance over the Earth's surface (Haversine), in kilometers. */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const decimalComma = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

/**
 * "a 1,2 km": deliberately coarse (the point is a street address, not a door) so it never reads as
 * exact. Under 100 m is "a menos de 100 m"; under 1 km rounds to 50 m; under 10 km to 100 m.
 */
export function formatDistance(km: number): string {
  if (km < 0.1) return 'a menos de 100 m';
  const meters = Math.round((km * 1000) / 50) * 50;
  if (meters < 1000) return `a ${meters} m`;
  if (km < 10) return `a ${decimalComma.format(Math.round(km * 10) / 10)} km`;
  return `a ${Math.round(km).toLocaleString('es-AR')} km`;
}

type Located = { location: Coordinates | null };

/** Distance text for a shop, or null when we don't know where we are or where it is. */
export function distanceLabel(origin: Coordinates | null, shop: Located): string | null {
  if (!origin || !shop.location) return null;
  return formatDistance(distanceKm(origin, shop.location));
}

/**
 * Closest first (or farthest first). Shops without a point always go last, in their original
 * order, so a missing address never looks like "far away" nor like "right here".
 */
export function sortByDistance<T extends Located>(
  items: T[],
  origin: Coordinates,
  direction: 'asc' | 'desc' = 'asc',
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  const located = items.flatMap((item) =>
    item.location ? [{ item, km: distanceKm(origin, item.location) }] : [],
  );
  const unknown = items.filter((item) => item.location === null);
  located.sort((a, b) => sign * (a.km - b.km));
  return [...located.map(({ item }) => item), ...unknown];
}
