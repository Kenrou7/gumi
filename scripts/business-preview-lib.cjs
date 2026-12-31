// Pure builders for the link preview of a business page (functions/[slug].js). CommonJS so
// jest and the Pages Function bundler load it as is. The static export carries Gumi's generic
// preview; link crawlers (WhatsApp, Google) don't run JavaScript, so the Function swaps in the
// tags of the business behind the address.

const SITE_NAME = 'Gumi';
const MAX_DESCRIPTION = 200;
// Same shape the database accepts for logo_path (business_logo_path_format).
const LOGO_PATH = /^[0-9a-f-]{36}\/[0-9]+\.jpg$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
// Tags the generic page already has and the business ones replace.
const REPLACED_META = [
  'description',
  'og:title',
  'og:description',
  'og:image',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
  'og:url',
  'twitter:card',
  'twitter:image',
];

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const isValidSlug = (slug) => SLUG.test(slug);

/** The `get_public_business` row as the preview needs it, or null (no shop, or paused). */
function parseBusinessRow(rows) {
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row || typeof row.name !== 'string' || row.name.trim() === '') return null;
  return {
    name: row.name.trim(),
    description: typeof row.description === 'string' ? row.description.trim() : '',
    address: typeof row.address === 'string' ? row.address.trim() : '',
    logoPath:
      typeof row.logo_path === 'string' && LOGO_PATH.test(row.logo_path) ? row.logo_path : null,
  };
}

function truncate(text, max) {
  const flat = text.replace(/\s+/g, ' ');
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

/** @param {{ name: string, description: string, address: string, logoPath: string | null }} business */
function previewTexts(business) {
  const description = business.description
    ? truncate(business.description, MAX_DESCRIPTION)
    : `Mirá los horarios y reservá en ${business.name}.`;
  return { title: `${business.name} · ${SITE_NAME}`, description };
}

function structuredData(business, { url, image, description }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: business.name,
    description,
    url,
    ...(image ? { image } : {}),
    ...(business.address
      ? { address: { '@type': 'PostalAddress', streetAddress: business.address } }
      : {}),
  };
  // `<` escaped so a name can never close the script tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** Head tags for one business: title, description, link preview, canonical and LocalBusiness. */
function buildBusinessTags(business, { appUrl, supabaseUrl, slug }) {
  const url = `${new URL(appUrl).origin}/${slug}`;
  const image = business.logoPath
    ? `${new URL(supabaseUrl).origin}/storage/v1/object/public/business-logos/${business.logoPath}`
    : null;
  const { title, description } = previewTexts(business);
  const meta = (key, value, attr = 'property') =>
    `<meta ${attr}="${key}" content="${escapeHtml(value)}"/>`;
  return [
    `<title>${escapeHtml(title)}</title>`,
    meta('description', description, 'name'),
    meta('og:title', title),
    meta('og:description', description),
    meta('og:url', url),
    `<link rel="canonical" href="${escapeHtml(url)}"/>`,
    // The logo is square: a large card would crop it, so it gets the small one.
    ...(image
      ? [
          meta('og:image', image),
          meta('og:image:alt', `Logo de ${business.name}`),
          meta('twitter:card', 'summary', 'name'),
          meta('twitter:image', image, 'name'),
        ]
      : []),
    `<script type="application/ld+json">${structuredData(business, { url, image, description })}</script>`,
  ];
}

const keyOf = (key) => key.replace(/[.:]/g, '\\$&');

/** Takes the generic tags out of the page and puts the business ones before </head>. A business
 * without a logo keeps the generic image and card (the tags are only removed when replaced). */
function injectBusinessPreview(html, business, options) {
  const tags = buildBusinessTags(business, options);
  const replaced = REPLACED_META.filter((key) => {
    if (business.logoPath) return true;
    return !/image|twitter:card/.test(key);
  });
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<link rel="canonical"[^>]*>/g, '');
  for (const key of replaced) {
    out = out.replace(new RegExp(`<meta (?:name|property)="${keyOf(key)}"[^>]*>`, 'g'), '');
  }
  return out.replace('</head>', `${tags.join('')}</head>`);
}

module.exports = { isValidSlug, parseBusinessRow, buildBusinessTags, injectBusinessPreview };
