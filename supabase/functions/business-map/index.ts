// Mapa chico con el pin del comercio para su página pública. Pide la imagen a Geoapify Static Maps
// (datos de OpenStreetMap) con la clave GEOAPIFY_API_KEY, que vive solo en los secrets de la
// función: el navegador pide `business-map?slug=…` y nunca ve la clave. Las coordenadas salen de la
// base por slug, no del pedido. Es pública (sin JWT, ver supabase/config.jsonc) porque la página
// del comercio se ve sin sesión y un <img> no puede mandar encabezados.
// Además, POST con {latitude, longitude, theme} dibuja el mapa de un punto todavía sin guardar (la
// vista previa al elegir la dirección): ahí sí exige sesión (se verifica adentro, porque el resto de
// la función es pública) y limita los pedidos por cuenta.
// Y GET `?check=<n>` dibuja uno de los lugares públicos fijos de smokePlaces.ts: lo usa el smoke del
// Deploy para probar la clave de Geoapify sin datos de nadie (ver docs/DEPLOY.md).
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  CACHE_CONTROL,
  CHECK_LIMIT,
  CHECK_WINDOW_MS,
  resolveCheck,
  PREVIEW_LIMIT,
  PREVIEW_WINDOW_MS,
  createRateLimiter,
  resolveMap,
  resolvePreview,
  type FetchedMap,
  type MapOutcome,
} from './mapLogic.ts';

// A point Geoapify has never drawn can take longer than a cached one (8 s timed out in dev).
const FETCH_TIMEOUT_MS = 20000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const previewAllowed = createRateLimiter(PREVIEW_LIMIT, PREVIEW_WINDOW_MS);
const checkAllowed = createRateLimiter(CHECK_LIMIT, CHECK_WINDOW_MS);

function reply(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function fetchMap(mapUrl: string): Promise<FetchedMap> {
  try {
    const response = await fetch(mapUrl, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    // Never the URL: it carries the key.
    if (!response.ok) console.error('geoapify static map answered', response.status);
    return {
      ok: response.ok,
      bytes: await response.arrayBuffer(),
      contentType: response.headers.get('content-type') ?? '',
    };
  } catch (error) {
    console.error('geoapify static map failed', error);
    return { ok: false, bytes: new ArrayBuffer(0), contentType: '' };
  }
}

function toResponse(outcome: MapOutcome, cacheControl: string): Response {
  if (outcome.kind === 'error') return reply(outcome.status, outcome.error);
  return new Response(outcome.bytes, {
    headers: {
      ...corsHeaders,
      'Content-Type': outcome.contentType,
      'Cache-Control': cacheControl,
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'GET' && req.method !== 'POST') return reply(405, 'method_not_allowed');

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiKey = Deno.env.get('GEOAPIFY_API_KEY');
  if (!url || !serviceKey || !apiKey) return reply(500, 'misconfigured');
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === 'POST') {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: caller, error: authError } = await admin.auth.getUser(token);
    if (authError || !caller.user) return reply(401, 'not_authenticated');
    const body = await req.json().catch(() => null);
    const outcome = await resolvePreview(body, {
      apiKey,
      fetchMap,
      allow: () => previewAllowed(caller.user.id),
    });
    // The point isn't saved anywhere: the browser may keep it a while, a shared CDN never.
    return toResponse(outcome, 'private, max-age=3600');
  }

  const params = new URL(req.url).searchParams;
  if (params.has('check')) {
    // Prueba de la clave de Geoapify (smoke del Deploy): un lugar público fijo, sin datos de nadie.
    const outcome = await resolveCheck(params, {
      apiKey,
      fetchMap,
      allow: () => checkAllowed('check'),
    });
    const response = toResponse(outcome, 'no-store');
    if ('place' in outcome) response.headers.set('X-Smoke-Place', outcome.place);
    return response;
  }

  const outcome = await resolveMap(params, {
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
    fetchMap,
  });
  return toResponse(outcome, CACHE_CONTROL);
});
