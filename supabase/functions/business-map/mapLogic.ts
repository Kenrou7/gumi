// Lógica pura de la función business-map (sin Deno ni red), para poder testearla con jest.

export const MAP_WIDTH = 600;
export const MAP_HEIGHT = 240;
export const MAP_ZOOM = 16;
const GEOAPIFY_STATIC_MAP_URL = 'https://maps.geoapify.com/v1/staticmap';
const LIGHT_STYLE = 'osm-bright';
const DARK_STYLE = 'dark-matter';
const PIN_COLOR = '#c2185b';
/** 7 días en el navegador y en el CDN: el mapa solo cambia si el comercio cambia de lugar. */
export const CACHE_CONTROL = 'public, max-age=604800, s-maxage=604800';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

export type BusinessPlace = {
  latitude: number | null;
  longitude: number | null;
  pausedAt: string | null;
};

export type FetchedMap = { ok: boolean; bytes: ArrayBuffer; contentType: string };

export type MapDeps = {
  findBusiness: (slug: string) => Promise<BusinessPlace | null>;
  fetchMap: (url: string) => Promise<FetchedMap>;
  apiKey: string;
};

export type MapOutcome =
  | { kind: 'image'; bytes: ArrayBuffer; contentType: string }
  | { kind: 'error'; status: 400 | 404 | 500 | 502; error: string };

/** Static map with a pin on the point, 2x so it stays sharp on dense screens. */
export function staticMapUrl(
  latitude: number,
  longitude: number,
  dark: boolean,
  apiKey: string,
): string {
  const point = `lonlat:${longitude},${latitude}`;
  const query = new URLSearchParams({
    style: dark ? DARK_STYLE : LIGHT_STYLE,
    width: String(MAP_WIDTH),
    height: String(MAP_HEIGHT),
    center: point,
    zoom: String(MAP_ZOOM),
    marker: `${point};type:awesome;color:${PIN_COLOR};size:large`,
    scaleFactor: '2',
    apiKey,
  });
  return `${GEOAPIFY_STATIC_MAP_URL}?${query}`;
}

/**
 * The map of a shop, looked up by slug in the database (the client never sends coordinates, so the
 * function can't be used to render a map of an arbitrary place). A paused shop counts as missing.
 */
export async function resolveMap(
  params: URLSearchParams,
  { findBusiness, fetchMap, apiKey }: MapDeps,
): Promise<MapOutcome> {
  const slug = params.get('slug') ?? '';
  if (!SLUG_PATTERN.test(slug)) return { kind: 'error', status: 400, error: 'invalid_slug' };
  let business: BusinessPlace | null;
  try {
    business = await findBusiness(slug);
  } catch (error) {
    // Logged so a missing grant or a broken query shows up in the function logs, not as a bare 500.
    console.error('business-map: business lookup failed', error);
    return { kind: 'error', status: 500, error: 'lookup_failed' };
  }
  if (
    business === null ||
    business.pausedAt !== null ||
    business.latitude === null ||
    business.longitude === null
  ) {
    return { kind: 'error', status: 404, error: 'not_found' };
  }
  const dark = params.get('theme') === 'dark';
  const map = await fetchMap(staticMapUrl(business.latitude, business.longitude, dark, apiKey));
  if (!map.ok || !map.contentType.startsWith('image/')) {
    return { kind: 'error', status: 502, error: 'map_unavailable' };
  }
  return { kind: 'image', bytes: map.bytes, contentType: map.contentType };
}
