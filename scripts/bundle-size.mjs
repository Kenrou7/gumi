// Uso: node scripts/bundle-size.mjs [dist]   (después de `npm run build:web`)
// Falla si el JS exportado supera scripts/bundle-budget.json. Subir el máximo es una decisión
// consciente: se edita ese archivo en el mismo PR que hace crecer la web.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { measureBundles, summarize, overBudget } = require('./bundle-size-lib.cjs');

const distDir = process.argv[2] ?? 'dist';
const budget = JSON.parse(readFileSync(new URL('./bundle-budget.json', import.meta.url), 'utf8'));
const bundles = measureBundles(distDir);
const summary = summarize(bundles);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

console.log('Mayores archivos JS (gzip):');
for (const b of [...bundles].sort((a, c) => c.gzip - a.gzip).slice(0, 5)) {
  console.log(`  ${kb(b.gzip).padStart(10)}  ${b.file}`);
}
console.log(`JS total   : ${kb(summary.totalGzip)} (máximo ${kb(budget.maxTotalGzipBytes)})`);
console.log(`JS inicial : ${kb(summary.initialGzip)} (máximo ${kb(budget.maxInitialGzipBytes)})`);

const problems = overBudget(summary, budget);
if (problems.length > 0) {
  for (const problem of problems) console.error(`❌ ${problem}`);
  console.error(
    'Si el aumento es a propósito, subí el máximo en scripts/bundle-budget.json y explicalo en el PR.',
  );
  process.exit(1);
}
