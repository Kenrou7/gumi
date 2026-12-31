// Brand and SEO pass over the static export (after `expo export`, before the headers step):
// default title, icons, manifest, link preview tags and canonical in every page, plus
// dist/sitemap.xml and dist/robots.txt. A build step instead of a custom +html shell because
// that shell hides the app's script bundle from the dev server.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import lib from './pages-seo-lib.cjs';

const { PUBLIC_PATHS, injectHead, buildSitemap, buildRobotsTxt } = lib;

// Files that are not addresses of their own: the business route (served for /<slug>), 404, tools.
const NOT_ADDRESSES = new Set(['[slug].html', '+not-found.html', '_sitemap.html']);

function pageFiles(dir, prefix = '') {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      return entry === 'assets' || entry.startsWith('_')
        ? []
        : pageFiles(path, `${prefix}${entry}/`);
    }
    return entry.endsWith('.html') && entry !== '_sitemap.html' ? [`${prefix}${entry}`] : [];
  });
}

const pathnameOf = (file) => {
  const route = `/${file.slice(0, -'.html'.length)}`;
  return route === '/index' ? '/' : route;
};

/** Top-level pages and folders that are not public. Folders get a trailing slash so a business
 * slug like /comercio-x isn't blocked by Disallow's prefix matching. Route groups like (app)
 * aren't URLs. */
function privateRobotsPaths(dist) {
  return readdirSync(dist).flatMap((entry) => {
    if (entry.startsWith('_') || entry.startsWith('(') || entry === 'assets') return [];
    if (statSync(join(dist, entry)).isDirectory()) return [`/${entry}/`];
    if (!entry.endsWith('.html') || NOT_ADDRESSES.has(entry)) return [];
    const path = pathnameOf(entry);
    return PUBLIC_PATHS.includes(path) ? [] : [`${path}$`];
  });
}

// What functions/[slug].js needs to look a business up: the public address and key (the same
// ones the app bundle carries; never a secret).
function writePreviewConfig(dist, appUrl) {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY para la vista previa de cada comercio.',
    );
  }
  writeFileSync(
    join(dist, 'preview-config.json'),
    JSON.stringify({ appUrl, supabaseUrl, supabaseKey }),
  );
}

function main(dist) {
  const appUrl = process.env.EXPO_PUBLIC_APP_URL;
  if (!appUrl) throw new Error('Falta EXPO_PUBLIC_APP_URL para el sitemap y las vistas previas.');
  for (const file of pageFiles(dist)) {
    const path = join(dist, file);
    writeFileSync(
      path,
      injectHead(readFileSync(path, 'utf8'), { appUrl, pathname: pathnameOf(file) }),
    );
  }
  writePreviewConfig(dist, appUrl);
  const noindex = process.env.EXPO_PUBLIC_ENV === 'development';
  writeFileSync(
    join(dist, 'robots.txt'),
    buildRobotsTxt({ noindex, appUrl, privatePaths: privateRobotsPaths(dist).sort() }),
  );
  if (!noindex) writeFileSync(join(dist, 'sitemap.xml'), buildSitemap(appUrl));
  console.log(readFileSync(join(dist, 'robots.txt'), 'utf8'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2] ?? 'dist');
