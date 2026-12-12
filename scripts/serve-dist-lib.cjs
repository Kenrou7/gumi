// Maps a URL path to a file of an `expo export` (static output) the way Cloudflare Pages serves it
// with the _redirects from pages-redirects.mjs: real files and pages first, then any single
// top-level segment goes to the business page ([slug].html).
const { join, normalize, sep } = require('node:path');

/**
 * @param {string} dist absolute path of the export
 * @param {string} urlPath decoded URL pathname, e.g. "/explorar"
 * @param {(file: string) => boolean} isFile
 * @returns {{ file: string, status: number }}
 */
function resolveFile(dist, urlPath, isFile) {
  const relative = normalize(urlPath)
    .replace(/^[/\\]+/, '')
    .replace(/[/\\]+$/, '');
  if (relative.split(sep).includes('..')) return notFound(dist);

  const base = join(dist, relative);
  const candidates =
    relative === '' ? [join(dist, 'index.html')] : [base, `${base}.html`, join(base, 'index.html')];
  const found = candidates.find(isFile);
  if (found) return { file: found, status: 200 };

  const isSingleSegment = relative !== '' && !relative.includes(sep);
  if (isSingleSegment) return { file: join(dist, '[slug].html'), status: 200 };
  return notFound(dist);
}

function notFound(dist) {
  return { file: join(dist, '+not-found.html'), status: 404 };
}

module.exports = { resolveFile };
