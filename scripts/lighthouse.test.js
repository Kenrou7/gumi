const fs = require('fs');
const path = require('path');
const {
  CATEGORIES,
  median,
  scoresOf,
  medianScores,
  belowMinimum,
} = require('./lighthouse-lib.cjs');

const report = (scores) => ({
  categories: Object.fromEntries(CATEGORIES.map((c) => [c, { score: scores[c] }])),
});

describe('lighthouse helpers', () => {
  it('takes the median of an odd and an even number of runs', () => {
    expect(median([60, 40, 50])).toBe(50);
    expect(median([40, 60])).toBe(50);
  });

  it('turns a report into 0-100 scores and rejects one without a category', () => {
    const scores = scoresOf(
      report({ performance: 0.564, accessibility: 1, 'best-practices': 0.96, seo: 0.91 }),
    );
    expect(scores).toEqual({ performance: 56, accessibility: 100, 'best-practices': 96, seo: 91 });
    expect(() => scoresOf({ categories: {} })).toThrow(/performance/);
  });

  it('takes the median per category over the runs', () => {
    const run = (performance) => ({
      performance,
      accessibility: 100,
      'best-practices': 100,
      seo: 90,
    });
    expect(medianScores([run(40), run(60), run(50)]).performance).toBe(50);
  });

  it('lists only the categories under their minimum', () => {
    const minimums = { performance: 50, accessibility: 100, 'best-practices': 96, seo: 90 };
    expect(
      belowMinimum(
        { performance: 50, accessibility: 100, 'best-practices': 96, seo: 90 },
        minimums,
      ),
    ).toEqual([]);
    expect(
      belowMinimum({ performance: 49, accessibility: 99, 'best-practices': 96, seo: 90 }, minimums),
    ).toEqual(['performance 49 < 50', 'accessibility 99 < 100']);
  });

  it('has a minimum for every category of every page in the budget', () => {
    const budget = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'lighthouse-budget.json'), 'utf8'),
    );
    for (const page of Object.values(budget.pages)) {
      expect(page.path.startsWith('/')).toBe(true);
      for (const category of CATEGORIES) expect(typeof page.minimums[category]).toBe('number');
    }
  });
});
