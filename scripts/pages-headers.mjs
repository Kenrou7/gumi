// Writes dist/_headers for Cloudflare Pages after `expo export`: CSP and the other security headers.
// The CSP depends on the Supabase URL (build-time env) and on the inline scripts Expo emits
// (hashed instead of allowing 'unsafe-inline' for scripts).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import lib from './pages-headers-lib.cjs';

const { inlineScriptHashes, buildCsp, buildHeadersFile } = lib;

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === 'assets' ? [] : htmlFiles(path);
    return entry.endsWith('.html') ? [path] : [];
  });
}

function main(dist) {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) throw new Error('Falta EXPO_PUBLIC_SUPABASE_URL para armar la CSP.');
  const hashes = new Set(
    htmlFiles(dist).flatMap((file) => inlineScriptHashes(readFileSync(file, 'utf8'))),
  );
  const noindex = process.env.EXPO_PUBLIC_ENV === 'development';
  const content = buildHeadersFile(
    buildCsp({
      supabaseUrl,
      scriptHashes: [...hashes],
      sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN?.trim(),
      posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim(),
    }),
    {
      noindex,
    },
  );
  writeFileSync(join(dist, '_headers'), content);
  console.log(`_headers:\n${content}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2] ?? 'dist');
