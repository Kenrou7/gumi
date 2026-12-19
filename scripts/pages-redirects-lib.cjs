// Pure builder for dist/_redirects (see pages-redirects.mjs). CommonJS so jest can load it as is.

// Pages applies _redirects before looking for files, so the catch-all business rule would
// swallow every static file at the top level (favicon, manifest, robots.txt…) unless each
// one gets its own rule first. First match wins.
const SKIP_HTML = new Set(['index.html', '[slug].html', '+not-found.html', '_sitemap.html']);
// Pages reads these itself; they are not served as addresses.
const PAGES_CONFIG_FILES = new Set(['_redirects', '_headers', '_routes.json']);

/** @param {{ name: string, isDirectory: boolean }[]} entries top-level entries of dist */
function topLevelPaths(entries) {
  return entries.flatMap(({ name, isDirectory }) => {
    // Layout groups like `(app)` aren't URLs: expo also exports their pages at the top level.
    if (name.startsWith('_') || name.startsWith('(') || name === 'assets') return [];
    if (isDirectory) return [`/${name}`];
    if (name.endsWith('.html')) return SKIP_HTML.has(name) ? [] : [`/${name.slice(0, -5)}`];
    return PAGES_CONFIG_FILES.has(name) ? [] : [`/${name}`];
  });
}

function buildRedirects(entries) {
  return [
    ...topLevelPaths(entries)
      .sort()
      .map((path) => `${path}  ${path}  200`),
    '/:slug  /[slug]  200',
  ];
}

module.exports = { buildRedirects };
