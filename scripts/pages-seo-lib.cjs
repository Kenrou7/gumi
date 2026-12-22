// Pure builders for the SEO / brand part of the static export (see pages-seo.mjs).
// CommonJS so jest can load it as is.

const SITE_NAME = 'Gumi';
// Title and description of each public page; the screens read the same file (PageMeta).
const PAGE_META = require('../src/config/pageMeta.json');
const DEFAULT_TITLE = PAGE_META['/'].title;
const DESCRIPTION = PAGE_META['/'].description;
const THEME_COLOR = '#C2185B';

/** Pages worth indexing. Everything else at the top level needs a session or is a tool. */
const PUBLIC_PATHS = Object.keys(PAGE_META);

const escapeAttr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const normalizeBase = (appUrl) => {
  const url = new URL(appUrl);
  return url.origin;
};

/** Tags every page gets: icons, manifest, theme color and the link preview (Open Graph, X). */
function brandTags(appUrl, { title = DEFAULT_TITLE, description = DESCRIPTION } = {}) {
  const base = normalizeBase(appUrl);
  const image = `${base}/og-image.png`;
  const meta = (attrs) => `<meta ${attrs.map(([k, v]) => `${k}="${escapeAttr(v)}"`).join(' ')}/>`;
  return [
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml"/>',
    '<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"/>',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>',
    '<link rel="manifest" href="/manifest.webmanifest"/>',
    meta([
      ['name', 'theme-color'],
      ['content', THEME_COLOR],
    ]),
    meta([
      ['name', 'description'],
      ['content', description],
    ]),
    meta([
      ['property', 'og:type'],
      ['content', 'website'],
    ]),
    meta([
      ['property', 'og:site_name'],
      ['content', SITE_NAME],
    ]),
    meta([
      ['property', 'og:locale'],
      ['content', 'es_AR'],
    ]),
    meta([
      ['property', 'og:title'],
      ['content', title],
    ]),
    meta([
      ['property', 'og:description'],
      ['content', description],
    ]),
    meta([
      ['property', 'og:image'],
      ['content', image],
    ]),
    meta([
      ['property', 'og:image:width'],
      ['content', '1200'],
    ]),
    meta([
      ['property', 'og:image:height'],
      ['content', '630'],
    ]),
    meta([
      ['property', 'og:image:alt'],
      ['content', 'Gumi, una gomita sonriente color frambuesa'],
    ]),
    meta([
      ['name', 'twitter:card'],
      ['content', 'summary_large_image'],
    ]),
    meta([
      ['name', 'twitter:image'],
      ['content', image],
    ]),
  ];
}

/** Canonical link and og:url, only for pages that have one fixed address. */
function addressTags(appUrl, pathname) {
  const url = `${normalizeBase(appUrl)}${pathname === '/' ? '' : pathname}`;
  const href = pathname === '/' ? `${url}/` : url;
  return [
    `<link rel="canonical" href="${escapeAttr(href)}"/>`,
    `<meta property="og:url" content="${escapeAttr(href)}"/>`,
  ];
}

/** Inserts tags before </head>; adds a default <title> only when the page has none. */
function injectHead(html, { appUrl, pathname }) {
  // A screen can set its own description / og:title (PageMeta); its value wins over the default.
  const alreadySet = (tag) => {
    const key = tag.match(/^<meta (?:name|property)="([^"]+)"/)?.[1];
    return key !== undefined && html.includes(`="${key}"`);
  };
  const pageMeta = PAGE_META[pathname];
  const title = pageMeta?.title ?? SITE_NAME;
  const tags = [
    ...(/<title[\s>]/.test(html) ? [] : [`<title>${escapeAttr(title)}</title>`]),
    ...brandTags(appUrl, pageMeta).filter((tag) => !alreadySet(tag)),
    ...(PUBLIC_PATHS.includes(pathname) ? addressTags(appUrl, pathname) : []),
  ];
  return html
    .replace(/<html lang="[^"]*"/, '<html lang="es-AR"')
    .replace('</head>', `${tags.join('')}</head>`);
}

function buildSitemap(appUrl) {
  const base = normalizeBase(appUrl);
  const urls = PUBLIC_PATHS.map((path) => `  <url><loc>${base}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// Link-preview crawlers (WhatsApp, Meta, X, Telegram, Slack) honour robots.txt: if the dev site
// shuts them out, sharing its link shows no preview (WhatsApp keeps loading forever).
const PREVIEW_CRAWLERS = [
  'WhatsApp',
  'facebookexternalhit',
  'meta-externalagent',
  'Twitterbot',
  'TelegramBot',
  'Slackbot',
];

// `noindex` is for the dev site: search engines must not list a copy of the product. Pages still
// carry `noindex` (header and meta), so a preview crawler reading them doesn't get them listed.
function buildRobotsTxt({ noindex, appUrl, privatePaths = [] }) {
  if (noindex) {
    const crawlers = PREVIEW_CRAWLERS.map((name) => `User-agent: ${name}`).join('\n');
    return `${crawlers}\nAllow: /\n\nUser-agent: *\nDisallow: /\n`;
  }
  return [
    'User-agent: *',
    'Allow: /',
    ...privatePaths.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${normalizeBase(appUrl)}/sitemap.xml`,
    '',
  ].join('\n');
}

module.exports = {
  PUBLIC_PATHS,
  brandTags,
  injectHead,
  buildSitemap,
  buildRobotsTxt,
};
