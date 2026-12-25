// Tamaño del JavaScript de la web exportada (carta gJQYDyHn): sirve para que el CI falle si crece
// más de lo acordado en scripts/bundle-budget.json.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const JS_DIR = path.join('_expo', 'static', 'js', 'web');
// Lo que baja cualquier visita antes de ver algo: el entry y el código común a todas las rutas.
const INITIAL_PREFIXES = ['entry-', '__common-', '__expo-metro-runtime-'];

/** @returns {{ file: string, raw: number, gzip: number, initial: boolean }[]} */
function measureBundles(distDir) {
  const dir = path.join(distDir, JS_DIR);
  if (!fs.existsSync(dir))
    throw new Error(`No hay JavaScript exportado en ${dir}: corré build:web.`);
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.js'))
    .map((file) => {
      const content = fs.readFileSync(path.join(dir, file));
      return {
        file,
        raw: content.length,
        gzip: zlib.gzipSync(content, { level: 9 }).length,
        initial: INITIAL_PREFIXES.some((prefix) => file.startsWith(prefix)),
      };
    });
}

/** @returns {{ totalGzip: number, initialGzip: number }} */
function summarize(bundles) {
  const sum = (items) => items.reduce((total, item) => total + item.gzip, 0);
  return { totalGzip: sum(bundles), initialGzip: sum(bundles.filter((b) => b.initial)) };
}

/** Lista de excesos sobre el presupuesto (vacía si todo está dentro). */
function overBudget(summary, budget) {
  const problems = [];
  if (summary.totalGzip > budget.maxTotalGzipBytes) {
    problems.push(
      `JS total ${summary.totalGzip} B (gzip) supera el máximo de ${budget.maxTotalGzipBytes} B`,
    );
  }
  if (summary.initialGzip > budget.maxInitialGzipBytes) {
    problems.push(
      `JS inicial ${summary.initialGzip} B (gzip) supera el máximo de ${budget.maxInitialGzipBytes} B`,
    );
  }
  return problems;
}

module.exports = { measureBundles, summarize, overBudget };
