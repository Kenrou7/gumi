const {
  KEEP_DAYS,
  MAX_KEPT_FILES,
  extractChunkPaths,
  parseManifest,
  planKept,
} = require('./pages-keep-assets-lib.cjs');

const DAY = 24 * 60 * 60 * 1000;
const A = '/_expo/static/js/web/avisos-aaa.js';
const B = '/_expo/static/js/web/perfil-bbb.js';
const C = '/_expo/static/js/web/entry-ccc.js';

describe('extractChunkPaths', () => {
  it('finds each screen file in a bundle or page, once', () => {
    const text = `import("${A}");f('${B}');<script src="${C}"></script> "${A}"`;
    expect(extractChunkPaths(text).sort()).toEqual([A, B, C].sort());
  });

  it('handles names with brackets and parentheses', () => {
    const name = '/_expo/static/js/web/[slug]-1f.js';
    expect(extractChunkPaths(`x("${name}")`)).toEqual([name]);
  });

  it('ignores other files', () => {
    expect(extractChunkPaths('/_expo/static/css/a.css /assets/x.js')).toEqual([]);
  });
});

describe('parseManifest', () => {
  it('reads a valid manifest', () => {
    expect(parseManifest(JSON.stringify({ [A]: 5 }))).toEqual({ [A]: 5 });
  });

  it('starts empty when the server answered a page, or the shape is wrong', () => {
    expect(parseManifest('<!doctype html>')).toEqual({});
    expect(parseManifest('[]')).toEqual({});
    expect(parseManifest(JSON.stringify({ '/etc/passwd': 1, [A]: 'x' }))).toEqual({});
  });
});

describe('planKept', () => {
  const now = 100 * DAY;

  it('keeps what the live version used, stamped now', () => {
    expect(planKept({ previous: {}, live: [A], inNewBuild: new Set(), now })).toEqual({ [A]: now });
  });

  it('carries over earlier versions until they are old, then drops them', () => {
    const previous = { [A]: now - 1 * DAY, [B]: now - (KEEP_DAYS + 1) * DAY };
    const plan = planKept({ previous, live: [], inNewBuild: new Set(), now });
    expect(Object.keys(plan)).toEqual([A]);
  });

  it('does not copy what the new build already ships (same hash, same file)', () => {
    expect(planKept({ previous: {}, live: [A, B], inNewBuild: new Set([A]), now })).toEqual({
      [B]: now,
    });
  });

  it('keeps the first-seen date of a file that is already recorded', () => {
    const previous = { [A]: now - 2 * DAY };
    expect(planKept({ previous, live: [A], inNewBuild: new Set(), now })[A]).toBe(now - 2 * DAY);
  });

  it('caps the total, dropping the oldest', () => {
    const previous = Object.fromEntries(
      Array.from({ length: MAX_KEPT_FILES + 5 }, (_, i) => [
        `/_expo/static/js/web/f${i}-x.js`,
        now - i * 1000,
      ]),
    );
    const plan = planKept({ previous, live: [], inNewBuild: new Set(), now });
    expect(Object.keys(plan)).toHaveLength(MAX_KEPT_FILES);
    expect(plan['/_expo/static/js/web/f0-x.js']).toBeDefined();
    expect(plan[`/_expo/static/js/web/f${MAX_KEPT_FILES + 4}-x.js`]).toBeUndefined();
  });
});
