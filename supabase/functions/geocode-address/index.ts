// Sugiere direcciones (con coordenadas) mientras el profe escribe. Usa el autocompletado de
// Geoapify (datos de OpenStreetMap, plan gratis con clave): Nominatim prohíbe el autocompletado y
// el Photon público rechaza (403) los pedidos desde servidores. La clave es el secret
// GEOAPIFY_API_KEY de la función y nunca llega al cliente. Solo para quien tiene sesión. El profe
// elige una sugerencia y lo guardado queda en `business`.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ADDRESS_MAX = 200;
const GEOAPIFY_URL = 'https://api.geoapify.com/v1/geocode/autocomplete';
const MAX_SUGGESTIONS = 5;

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

type GeoapifyResult = {
  lat?: number;
  lon?: number;
  name?: string;
  street?: string;
  housenumber?: string;
  city?: string;
  district?: string;
  state?: string;
};

function toSuggestion(result: GeoapifyResult) {
  const latitude = round5(Number(result.lat));
  const longitude = round5(Number(result.lon));
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const { name, street, housenumber, city, district, state } = result;
  return { latitude, longitude, name, street, housenumber, city: city ?? district, state };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const geoapifyKey = Deno.env.get('GEOAPIFY_API_KEY');
  if (!url || !serviceKey || !geoapifyKey) return reply(500, { error: 'misconfigured' });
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
    text: address,
    filter: 'countrycode:ar',
    lang: 'es',
    limit: String(MAX_SUGGESTIONS),
    format: 'json',
    apiKey: geoapifyKey,
  });
  const response = await fetch(`${GEOAPIFY_URL}?${query}`);
  if (!response.ok) {
    console.error('geoapify failed', response.status);
    return reply(502, { error: 'geocoder_unavailable' });
  }
  const { results = [] } = (await response.json()) as { results?: GeoapifyResult[] };
  const suggestions = results.map(toSuggestion).filter((suggestion) => suggestion !== null);
  return reply(200, { suggestions });
});
