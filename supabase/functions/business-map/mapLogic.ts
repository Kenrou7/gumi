// Lógica pura de la función business-map (sin Deno ni red), para poder testearla con jest.

import { createRateLimiter } from '../_shared/rateLimiter.ts';
import { smokePlaceAt } from './smokePlaces.ts';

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
  | { kind: 'error'; status: 400 | 404 | 429 | 500 | 502; error: string };

export type PreviewDeps = {
  fetchMap: (url: string) => Promise<FetchedMap>;
  apiKey: string;
  /** Whether this account still has previews left in the current window (and counts this one). */
  allow: () => boolean;
};

/** Previews per account per window: enough to try a few addresses, not a free maps service. */
export const PREVIEW_LIMIT = 20;
export const PREVIEW_WINDOW_MS = 60_000;

export { createRateLimiter };

/** Chequeos del smoke por hora y por worker: sobran para un chequeo diario con un reintento. */
export const CHECK_LIMIT = 10;
export const CHECK_WINDOW_MS = 3_600_000;
const CHECK_INDEX_PATTERN = /^\d{1,9}$/;

export type CheckDeps = Pick<PreviewDeps, 'fetchMap' | 'apiKey' | 'allow'>;
export type CheckOutcome =
  MapOutcome | (Extract<MapOutcome, { kind: 'image' }> & { place: string });

/**
 * Prueba de la clave de Geoapify para el smoke del Deploy: dibuja uno de los lugares públicos fijos
 * de smokePlaces.ts (índice módulo la cantidad), sin sesión pero con límite de pedidos. Nunca acepta
 * coordenadas del cliente, así que no sirve de servicio de mapas gratis. Devuelve también qué lugar
 * tocó, para que el log lo diga y una falla se pueda repetir.
 */
export async function resolveCheck(
  params: URLSearchParams,
  { fetchMap, apiKey, allow }: CheckDeps,
): Promise<CheckOutcome> {
  const raw = params.get('check') ?? '';
  if (!CHECK_INDEX_PATTERN.test(raw)) return { kind: 'error', status: 400, error: 'invalid_check' };
  if (!allow()) return { kind: 'error', status: 429, error: 'too_many_requests' };
  const index = Number(raw);
  const place = smokePlaceAt(index);
  const map = await fetchMap(staticMapUrl(place.latitude, place.longitude, false, apiKey));
  if (!map.ok || !map.contentType.startsWith('image/')) {
    return { kind: 'error', status: 502, error: 'map_unavailable' };
  }
  return { kind: 'image', bytes: map.bytes, contentType: map.contentType, place: place.name };
}

function inRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= max;
}

/**
 * The map of a point the teacher just picked, before the shop exists or is saved. The caller must
 * already be signed in (checked by the function) and is rate limited, so it can't be used as a free
 * map service with our key.
 */
export async function resolvePreview(
  body: unknown,
  { fetchMap, apiKey, allow }: PreviewDeps,
): Promise<MapOutcome> {
  const { latitude, longitude, theme } = (body ?? {}) as Record<string, unknown>;
  if (!inRange(latitude, 90) || !inRange(longitude, 180)) {
    return { kind: 'error', status: 400, error: 'invalid_coordinates' };
  }
  if (!allow()) return { kind: 'error', status: 429, error: 'too_many_requests' };
  const map = await fetchMap(staticMapUrl(latitude, longitude, theme === 'dark', apiKey));
  if (!map.ok || !map.contentType.startsWith('image/')) {
    return { kind: 'error', status: 502, error: 'map_unavailable' };
  }
  return { kind: 'image', bytes: map.bytes, contentType: map.contentType };
}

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
