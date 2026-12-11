// Writes dist/_redirects for Cloudflare Pages after `expo export`.
// Business pages live at /<slug>, served by the [slug] route. Pages applies _redirects before
// looking for files, so every real top-level page gets its own rule first (first match wins).
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const SKIP = new Set(['index.html', '[slug].html', '+not-found.html', '_sitemap.html']);

function realTopLevelPaths(dir) {
  return readdirSync(dir).flatMap((entry) => {
    // Layout groups like `(app)` aren't URLs: expo also exports their pages at the top level.
    if (entry.startsWith('_') || entry.startsWith('(') || entry === 'assets') return [];
    if (statSync(join(dir, entry)).isDirectory()) return [`/${entry}`];
    if (entry.endsWith('.html') && !SKIP.has(entry)) return [`/${entry.slice(0, -'.html'.length)}`];
    return [];
  });
}

const rules = [
  ...realTopLevelPaths(DIST)
    .sort()
    .map((path) => `${path}  ${path}  200`),
  '/:slug  /[slug]  200',
];
writeFileSync(join(DIST, '_redirects'), `${rules.join('\n')}\n`);
console.log(`_redirects:\n${rules.join('\n')}`);
