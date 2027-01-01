// After `expo export`, before publishing: keep the previous version's screen files available.
// Without this, a tab opened before a Deploy fails when it opens a screen it had not loaded yet.
// Also adds the 404.html that makes Pages answer 404 (not index.html with 200) for missing files.
// Never fails the Deploy: with nothing to keep, the web is published as it is (a warning says so).
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import lib from './pages-keep-assets-lib.cjs';

const DIST = process.argv[2] ?? 'dist';
const BASE = (process.env.EXPO_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
const MAX_PASSES = 4; // entry script -> its lazy chunks -> theirs…

function warn(message) {
  console.log(`::warning::pages-keep-assets: ${message}`);
}

async function fetchText(path) {
  const response = await fetch(`${BASE}${path}`);
  if (!response.ok) throw new Error(`${path} → ${response.status}`);
  return response.text();
}

/** Every screen file the live version can ask for: its page's scripts and what they mention. */
async function liveChunkPaths() {
  const found = new Set(lib.scriptPathsOf(await fetchText('/')));
  let pending = [...found];
  for (let pass = 0; pass < MAX_PASSES && pending.length > 0; pass += 1) {
    const texts = await Promise.all(pending.map((path) => fetchText(path)));
    pending = texts.flatMap(lib.extractChunkPaths).filter((path) => !found.has(path));
    pending.forEach((path) => found.add(path));
  }
  return found;
}

function distChunkPaths() {
  const dir = join(DIST, '_expo/static/js/web');
  return new Set(readdirSync(dir).map((name) => `/_expo/static/js/web/${name}`));
}

async function downloadInto(path) {
  const response = await fetch(`${BASE}${path}`);
  const type = response.headers.get('content-type') ?? '';
  // A missing file can come back as the site's page (200, HTML): that is not a screen file.
  if (!response.ok || type.includes('text/html')) throw new Error(`${path} → ${response.status}`);
  const target = join(DIST, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(await response.arrayBuffer()));
}

function addNotFoundPage() {
  // A real 404 for anything that does not exist; the app's own "not found" screen is the body.
  copyFileSync(join(DIST, '+not-found.html'), join(DIST, '404.html'));
}

async function main() {
  addNotFoundPage();
  if (!BASE) return warn('EXPO_PUBLIC_APP_URL is empty: nothing kept from the previous version.');

  let previous = {};
  try {
    previous = lib.parseManifest(await fetchText(lib.MANIFEST_PATH));
  } catch {
    // First Deploy with this step: no manifest yet.
  }
  let live = new Set();
  try {
    live = await liveChunkPaths();
  } catch (error) {
    warn(`could not read the live version (${error.message}); keeping only what was recorded.`);
  }

  const plan = lib.planKept({
    previous,
    live: [...live],
    inNewBuild: distChunkPaths(),
    now: Date.now(),
  });
  const kept = {};
  for (const [path, since] of Object.entries(plan)) {
    if (existsSync(join(DIST, path))) continue;
    try {
      await downloadInto(path);
      kept[path] = since;
    } catch (error) {
      warn(`could not keep ${error.message}`);
    }
  }
  writeFileSync(join(DIST, lib.MANIFEST_PATH), JSON.stringify(kept));
  console.log(`Kept ${Object.keys(kept).length} screen files of earlier versions.`);
}

await main();
