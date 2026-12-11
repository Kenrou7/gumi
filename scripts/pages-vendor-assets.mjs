// Moves dist/assets/node_modules to dist/assets/vendor after `expo export`.
// `wrangler pages deploy` never uploads folders named node_modules, and that's where expo puts
// the font files (Baloo 2, Figtree, the icon fonts). Without this step they 404 in production,
// fall through to the app's HTML and the browser draws system fonts and blank icons.
import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join } from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const FROM = 'assets/node_modules/';
const TO = 'assets/vendor/';
const TEXT_FILES = new Set(['.html', '.js', '.css', '.json', '.map']);

function textFilesIn(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return textFilesIn(path);
    return TEXT_FILES.has(extname(entry)) ? [path] : [];
  });
}

const source = join(DIST, FROM);
if (!existsSync(source)) {
  console.log(`No hay ${FROM} en ${DIST}: nada que mover.`);
  process.exit(0);
}
if (existsSync(join(DIST, TO))) throw new Error(`${join(DIST, TO)} ya existe: no piso nada.`);

renameSync(source, join(DIST, TO));
let rewritten = 0;
for (const file of textFilesIn(DIST)) {
  const content = readFileSync(file, 'utf8');
  if (!content.includes(FROM)) continue;
  writeFileSync(file, content.replaceAll(FROM, TO));
  rewritten += 1;
}
console.log(`${FROM} → ${TO} (${rewritten} archivos actualizados)`);
