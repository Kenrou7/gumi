// Busca las coordenadas de una dirección en Nominatim (OpenStreetMap). Solo para quien tiene sesión:
// la política de uso de Nominatim pide un User-Agent propio y no permite uso masivo, así que la
// consulta sale del servidor. El profe confirma el resultado; lo guardado queda en `business`.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ADDRESS_MAX = 200;
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'Gumi-turnos/1.0 (geocodificacion de direcciones de comercios)';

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
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'ar',
    'accept-language': 'es',
  });
  const response = await fetch(`${NOMINATIM_URL}?${query}`, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!response.ok) {
    console.error('nominatim failed', response.status);
    return reply(502, { error: 'geocoder_unavailable' });
  }
  const results = (await response.json()) as { lat: string; lon: string; display_name: string }[];
  const best = results[0];
  if (!best) return reply(200, { found: false });

  const latitude = round5(Number(best.lat));
  const longitude = round5(Number(best.lon));
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return reply(502, { error: 'geocoder_unavailable' });
  }
  return reply(200, { found: true, latitude, longitude, label: best.display_name });
});
