const fs = require('fs');
const os = require('os');
const path = require('path');
const { measureBundles, summarize, overBudget } = require('./bundle-size-lib.cjs');

function fakeDist(files) {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-'));
  const dir = path.join(dist, '_expo', 'static', 'js', 'web');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files))
    fs.writeFileSync(path.join(dir, name), content);
  return dist;
}

describe('bundle size', () => {
  it('separates the initial JS (entry, common, runtime) from the per-route chunks', () => {
    const dist = fakeDist({
      'entry-abc.js': 'a'.repeat(1000),
      '__common-abc.js': 'b'.repeat(1000),
      'explorar-abc.js': 'c'.repeat(1000),
      'notes.txt': 'ignored',
    });
    const bundles = measureBundles(dist);
    expect(bundles.map((b) => b.file).sort()).toEqual([
      '__common-abc.js',
      'entry-abc.js',
      'explorar-abc.js',
    ]);
    const summary = summarize(bundles);
    expect(summary.totalGzip).toBeGreaterThan(summary.initialGzip);
    expect(summary.initialGzip).toBeGreaterThan(0);
  });

  it('reports each limit that was exceeded and nothing when within budget', () => {
    const summary = { totalGzip: 100, initialGzip: 60 };
    expect(overBudget(summary, { maxTotalGzipBytes: 100, maxInitialGzipBytes: 60 })).toEqual([]);
    expect(overBudget(summary, { maxTotalGzipBytes: 99, maxInitialGzipBytes: 60 })).toHaveLength(1);
    expect(overBudget(summary, { maxTotalGzipBytes: 99, maxInitialGzipBytes: 59 })).toHaveLength(2);
  });

  it('fails clearly when there is no export', () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-'));
    expect(() => measureBundles(empty)).toThrow(/build:web/);
  });

  it('keeps a budget file with both limits', () => {
    const budget = JSON.parse(fs.readFileSync(path.join(__dirname, 'bundle-budget.json'), 'utf8'));
    expect(budget.maxTotalGzipBytes).toBeGreaterThan(budget.maxInitialGzipBytes);
    expect(budget.maxInitialGzipBytes).toBeGreaterThan(0);
  });
});
