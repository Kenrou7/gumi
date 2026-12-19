// Mapa chico con el pin del comercio para su página pública. Pide la imagen a Geoapify Static Maps
// (datos de OpenStreetMap) con la clave GEOAPIFY_API_KEY, que vive solo en los secrets de la
// función: el navegador pide `business-map?slug=…` y nunca ve la clave. Las coordenadas salen de la
// base por slug, no del pedido. Es pública (sin JWT, ver supabase/config.jsonc) porque la página
// del comercio se ve sin sesión y un <img> no puede mandar encabezados.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { CACHE_CONTROL, resolveMap } from './mapLogic.ts';

const FETCH_TIMEOUT_MS = 8000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

function reply(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'GET') return reply(405, 'method_not_allowed');

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiKey = Deno.env.get('GEOAPIFY_API_KEY');
  if (!url || !serviceKey || !apiKey) return reply(500, 'misconfigured');
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const outcome = await resolveMap(new URL(req.url).searchParams, {
    apiKey,
    findBusiness: async (slug) => {
      const { data, error } = await admin
        .from('business')
        .select('latitude, longitude, paused_at')
        .eq('slug', slug)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data
        ? { latitude: data.latitude, longitude: data.longitude, pausedAt: data.paused_at }
        : null;
    },
    fetchMap: async (mapUrl) => {
      try {
        const response = await fetch(mapUrl, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
        return {
          ok: response.ok,
          bytes: await response.arrayBuffer(),
          contentType: response.headers.get('content-type') ?? '',
        };
      } catch (error) {
        console.error('geoapify static map failed', error);
        return { ok: false, bytes: new ArrayBuffer(0), contentType: '' };
      }
    },
  });

  if (outcome.kind === 'error') return reply(outcome.status, outcome.error);
  return new Response(outcome.bytes, {
    headers: {
      ...corsHeaders,
      'Content-Type': outcome.contentType,
      'Cache-Control': CACHE_CONTROL,
    },
  });
});
