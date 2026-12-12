// Serves an `expo export` like Cloudflare Pages does, for the e2e run.
// Usage: node scripts/serve-dist.mjs <dir> <port>
// The e2e used to run against `expo start` (Metro), whose memory grows with every page it
// bundles until it crashed mid-run on CI; a static server stays flat and tests what we deploy.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';

import lib from './serve-dist-lib.cjs';

const { resolveFile } = lib;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const [dirArg, portArg] = process.argv.slice(2);
if (!dirArg || !portArg) throw new Error('Usage: node scripts/serve-dist.mjs <dir> <port>');
const dist = resolve(dirArg);
statSync(dist); // fail at startup if the export is missing

// A missing path is an expected answer here (try the next candidate), not an error.
function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const { file, status } = resolveFile(dist, pathname, isFile);
  res.writeHead(status, {
    'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(res);
}).listen(Number(portArg), '127.0.0.1', () => {
  console.log(`Serving ${dist} at http://127.0.0.1:${portArg}`);
});
