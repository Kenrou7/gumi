// Pure helpers for pages-keep-assets.mjs. CommonJS so jest can load it as is.
//
// A Deploy replaces every file, but a tab opened before it still asks for the old screen files
// (`/_expo/static/js/web/<name>-<hash>.js`). The Deploy therefore copies the previous version's
// files into the new dist and records them in a manifest, so they stay available for a while.

const KEEP_DAYS = 7;
// Pages allows 20,000 files per deployment: a busy week of dev Deploys must never get near it.
const MAX_KEPT_FILES = 3000;
const MANIFEST_PATH = '/_expo/kept.json';
const DAY_MS = 24 * 60 * 60 * 1000;

const CHUNK_PATH = /\/_expo\/static\/js\/web\/[^"'`\s\\]+?\.js/g;

/** Every screen-file path a page or bundle mentions, without repeats. */
function extractChunkPaths(text) {
  return [...new Set(text.match(CHUNK_PATH) ?? [])];
}

/** The entry scripts an HTML page loads. */
function scriptPathsOf(html) {
  return extractChunkPaths(html);
}

/** @returns {Record<string, number>} path -> first time it was kept (ms); anything odd is dropped. */
function parseManifest(text) {
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return Object.fromEntries(
      Object.entries(data).filter(
        ([path, since]) => path.startsWith('/_expo/static/js/web/') && Number.isFinite(since),
      ),
    );
  } catch {
    // Not there yet, or the server answered a page instead of the file: start from nothing.
    return {};
  }
}

/**
 * Which paths to keep: the previous manifest's still-young entries plus the ones the live
 * version used, minus what the new build already ships. Oldest go first when over the cap.
 * @param {{ previous: Record<string, number>, live: string[], inNewBuild: Set<string>, now: number }} input
 * @returns {Record<string, number>}
 */
function planKept({ previous, live, inNewBuild, now }) {
  const merged = { ...previous };
  for (const path of live) merged[path] ??= now;
  const kept = Object.entries(merged)
    .filter(([path, since]) => !inNewBuild.has(path) && now - since < KEEP_DAYS * DAY_MS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_KEPT_FILES);
  return Object.fromEntries(kept);
}

module.exports = {
  KEEP_DAYS,
  MAX_KEPT_FILES,
  MANIFEST_PATH,
  extractChunkPaths,
  scriptPathsOf,
  parseManifest,
  planKept,
};
