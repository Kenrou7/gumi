// Link preview of each business (gumi.ar/<slug>). The site is a static export, and WhatsApp or
// Google read the HTML without running JavaScript, so this Pages Function swaps the generic
// Gumi tags for the business's own (name, description, logo). Only public data: the same
// get_public_business call the page makes, with the publishable key. Anything that goes wrong
// serves the page untouched (the generic preview), never an error.
import lib from '../scripts/business-preview-lib.cjs';

const { isValidSlug, parseBusinessRow, injectBusinessPreview } = lib;

const CACHE_SECONDS = 600;
const FETCH_TIMEOUT_MS = 3000;
// Written next to the pages by scripts/pages-seo.mjs: the public Supabase address and key.
const CONFIG_PATH = '/preview-config.json';

let configPromise;

function loadConfig(env, origin) {
  configPromise ??= env.ASSETS.fetch(new Request(`${origin}${CONFIG_PATH}`)).then((res) => {
    if (!res.ok) throw new Error(`preview-config.json respondió ${res.status}`);
    return res.json();
  });
  // A failed read is retried on the next request instead of sticking.
  configPromise.catch(() => {
    configPromise = undefined;
  });
  return configPromise;
}

async function fetchBusiness(config, slug) {
  const res = await fetch(`${config.supabaseUrl}/rest/v1/rpc/get_public_business`, {
    method: 'POST',
    headers: {
      apikey: config.supabaseKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_slug: slug }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`get_public_business respondió ${res.status}`);
  return parseBusinessRow(await res.json());
}

/** The business (or null when there is none), kept 10 minutes so the database isn't asked on
 * every visit. A lookup that fails is not kept. */
async function cachedBusiness(config, slug) {
  const cache = caches.default;
  const key = new Request(`${config.appUrl}/__preview-cache/${slug}`);
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const business = await fetchBusiness(config, slug);
  await cache.put(
    key,
    new Response(JSON.stringify(business), {
      headers: { 'Cache-Control': `max-age=${CACHE_SECONDS}`, 'Content-Type': 'application/json' },
    }),
  );
  return business;
}

export async function onRequestGet({ request, env, next, params }) {
  const response = await next();
  const slug = String(params.slug ?? '');
  if (!isValidSlug(slug) || !response.headers.get('Content-Type')?.includes('text/html')) {
    return response;
  }
  try {
    const config = await loadConfig(env, new URL(request.url).origin);
    const business = await cachedBusiness(config, slug);
    if (!business) return response;
    const html = injectBusinessPreview(await response.clone().text(), business, {
      appUrl: config.appUrl,
      supabaseUrl: config.supabaseUrl,
      slug,
    });
    // Same status and headers (CSP, cache rules), except the ones that describe the old body.
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    headers.delete('ETag');
    return new Response(html, { status: response.status, headers });
  } catch (error) {
    console.error(`Vista previa de /${slug}: ${error.message}`);
    return response;
  }
}
