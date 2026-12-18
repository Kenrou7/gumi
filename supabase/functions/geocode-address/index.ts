// Sugiere direcciones (con coordenadas) mientras el profe escribe. Usa Photon (komoot), un buscador
// con autocompletado sobre datos de OpenStreetMap, gratis y sin clave: Nominatim prohíbe el
// autocompletado en su política de uso. Solo para quien tiene sesión; la consulta sale del
// servidor. El profe elige una sugerencia y lo guardado queda en `business`.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ADDRESS_MAX = 200;
const PHOTON_URL = 'https://photon.komoot.io/api/';
const USER_AGENT = 'Gumi-turnos/1.0 (autocompletado de direcciones de comercios)';
const MAX_SUGGESTIONS = 5;
// Caja de Argentina (oeste, sur, este, norte): prioriza resultados de acá.
const ARGENTINA_BBOX = '-73.6,-55.1,-53.6,-21.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** 5 decimales ≈ 1 m: lo que guarda la base. */
function round5(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | undefined>;
};

function toSuggestion(feature: PhotonFeature) {
  const [lon, lat] = feature.geometry?.coordinates ?? [];
  const latitude = round5(Number(lat));
  const longitude = round5(Number(lon));
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const { name, street, housenumber, city, district, state } = feature.properties ?? {};
  return { latitude, longitude, name, street, housenumber, city: city ?? district, state };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply(500, { error: 'misconfigured' });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: caller, error: authError } = await admin.auth.getUser(token);
  if (authError || !caller.user) return reply(401, { error: 'not_authenticated' });

  const body = await req.json().catch(() => null);
  const address = typeof body?.address === 'string' ? body.address.trim() : '';
  if (address.length === 0 || address.length > ADDRESS_MAX) {
    return reply(400, { error: 'invalid_address' });
  }

  const query = new URLSearchParams({
    q: address,
    limit: String(MAX_SUGGESTIONS * 2),
    bbox: ARGENTINA_BBOX,
  });
  const response = await fetch(`${PHOTON_URL}?${query}`, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!response.ok) {
    console.error('photon failed', response.status);
    return reply(502, { error: 'geocoder_unavailable' });
  }
  const collection = (await response.json()) as { features?: PhotonFeature[] };
  const suggestions = (collection.features ?? [])
    .filter((feature) => feature.properties?.countrycode === 'AR')
    .map(toSuggestion)
    .filter((suggestion) => suggestion !== null)
    .slice(0, MAX_SUGGESTIONS);
  return reply(200, { suggestions });
});
