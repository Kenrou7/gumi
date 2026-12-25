// Lighthouse (modo celular, el predeterminado) sobre las pantallas principales.
// Uso: node scripts/lighthouse.mjs <urlBase> [corridas=3]
// Necesita la web servida (scripts/serve-dist.mjs) y Chrome. Falla si algún puntaje queda por debajo
// de scripts/lighthouse-budget.json. Lo corre .github/workflows/lighthouse.yml, aparte del Deploy.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { CATEGORIES, scoresOf, medianScores, belowMinimum } = require('./lighthouse-lib.cjs');

// Versión fija: un Lighthouse nuevo cambia los puntajes sin que cambie la web.
const LIGHTHOUSE = 'lighthouse@13.9.1';
const CHROME_FLAGS = '--headless=new --no-sandbox --disable-gpu --window-size=412,823';

const [baseArg, runsArg] = process.argv.slice(2);
if (!baseArg) throw new Error('Uso: node scripts/lighthouse.mjs <urlBase> [corridas]');
const base = baseArg.replace(/\/$/, '');
const runs = Number(runsArg ?? 3);
const budget = JSON.parse(
  readFileSync(new URL('./lighthouse-budget.json', import.meta.url), 'utf8'),
);

function runOnce(url) {
  const stdout = execFileSync(
    'npx',
    [
      '--yes',
      LIGHTHOUSE,
      url,
      `--only-categories=${CATEGORIES.join(',')}`,
      `--chrome-flags=${CHROME_FLAGS}`,
      '--max-wait-for-fcp=60000',
      '--output=json',
      '--output-path=stdout',
      '--quiet',
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  return scoresOf(JSON.parse(stdout));
}

const failures = [];
for (const [name, { path, minimums }] of Object.entries(budget.pages)) {
  const scores = medianScores(Array.from({ length: runs }, () => runOnce(`${base}${path}`)));
  console.log(`${name.padEnd(10)} ${JSON.stringify(scores)}`);
  for (const problem of belowMinimum(scores, minimums)) failures.push(`${name}: ${problem}`);
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`❌ ${failure}`);
  process.exit(1);
}
