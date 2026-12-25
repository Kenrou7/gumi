// Lógica pura de scripts/lighthouse.mjs (carta gJQYDyHn): mediana de varias corridas y
// comparación con los puntajes mínimos de scripts/lighthouse-budget.json.

const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Puntaje 0-100 por categoría de un reporte JSON de Lighthouse. */
function scoresOf(report) {
  const scores = {};
  for (const category of CATEGORIES) {
    const score = report.categories?.[category]?.score;
    if (typeof score !== 'number') throw new Error(`El reporte no trae la categoría ${category}`);
    scores[category] = Math.round(score * 100);
  }
  return scores;
}

/** Mediana por categoría de varias corridas (una sola corrida de Lighthouse es muy ruidosa). */
function medianScores(runs) {
  const scores = {};
  for (const category of CATEGORIES) scores[category] = median(runs.map((run) => run[category]));
  return scores;
}

/** Categorías que quedaron por debajo del mínimo: ["performance 62 < 70", ...]. */
function belowMinimum(scores, minimums) {
  return CATEGORIES.filter((category) => scores[category] < minimums[category]).map(
    (category) => `${category} ${scores[category]} < ${minimums[category]}`,
  );
}

module.exports = { CATEGORIES, median, scoresOf, medianScores, belowMinimum };
