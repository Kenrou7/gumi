// Writes dist/_redirects for Cloudflare Pages after `expo export`.
// Business pages live at /<slug>, served by the [slug] route (rules in pages-redirects-lib.cjs).
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import lib from './pages-redirects-lib.cjs';

const DIST = process.argv[2] ?? 'dist';

const entries = readdirSync(DIST, { withFileTypes: true }).map((entry) => ({
  name: entry.name,
  isDirectory: entry.isDirectory(),
}));
const rules = lib.buildRedirects(entries);
writeFileSync(join(DIST, '_redirects'), `${rules.join('\n')}\n`);
console.log(`_redirects:\n${rules.join('\n')}`);
