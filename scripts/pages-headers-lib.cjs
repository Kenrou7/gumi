// Pure builders for dist/_headers (see pages-headers.mjs). CommonJS so jest can load it as is.
const { createHash } = require('node:crypto');

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;

function inlineScriptHashes(html) {
  return [...html.matchAll(INLINE_SCRIPT)]
    .map((match) => match[1])
    .filter((code) => code.trim() !== '')
    .map((code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
}

// The Sentry DSN is https://<key>@<host>/<project>: error reports go to its host (EU region).
// No DSN means no reporting, so nothing extra is allowed.
function sentryOrigin(sentryDsn) {
  return sentryDsn ? [new URL(sentryDsn).origin] : [];
}

// Usage analytics (PostHog, EU region) go to the configured host. No host means no analytics.
function posthogOrigin(posthogHost) {
  return posthogHost ? [new URL(posthogHost).origin] : [];
}

function buildCsp({ supabaseUrl, scriptHashes, sentryDsn, posthogHost }) {
  const origin = new URL(supabaseUrl).origin;
  const directives = {
    'default-src': ["'self'"],
    'script-src': ["'self'", ...scriptHashes],
    // react-native-web injects its stylesheet at runtime, so inline styles are unavoidable.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', origin],
    'font-src': ["'self'", 'data:'],
    // data:/blob: so the avatar picker can read back the image it just resized in the browser.
    'connect-src': [
      "'self'",
      'data:',
      'blob:',
      origin,
      ...sentryOrigin(sentryDsn),
      ...posthogOrigin(posthogHost),
    ],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

// `noindex` is for the dev site: search engines must not list a copy of the product.
// The *.pages.dev address never gets indexed either: gumi.ar is the one canonical home.
function buildHeadersFile(csp, { noindex = false } = {}) {
  return [
    'https://:project.pages.dev/*',
    '  X-Robots-Tag: noindex',
    // The service worker is checked against the server on every start, so a new version (it
    // handles push) is never held back by the browser's HTTP cache.
    '/sw.js',
    '  Cache-Control: no-cache',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    ...(noindex ? ['  X-Robots-Tag: noindex, nofollow'] : []),
    '  X-Frame-Options: DENY',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(self), payment=(), usb=()',
    '  Strict-Transport-Security: max-age=31536000',
    '',
  ].join('\n');
}

module.exports = { inlineScriptHashes, buildCsp, buildHeadersFile };
