import {
  MAX_TAGS,
  MAX_TAG_LENGTH,
  filterByTag,
  normalizeTag,
  suggestTags,
  tagProblem,
  tagsInUse,
} from './tagLogic';

describe('normalizeTag', () => {
  it('lowercases and collapses spaces but keeps accents', () => {
    expect(normalizeTag('  Cerámica   para  NIÑOS ')).toBe('cerámica para niños');
  });

  it('keeps "ceramica" and "cerámica" as different tags', () => {
    expect(normalizeTag('Ceramica')).not.toBe(normalizeTag('cerámica'));
  });
});

describe('tagProblem', () => {
  it('accepts a new tag', () => {
    expect(tagProblem('Torno', ['cerámica'])).toBeNull();
  });

  it('rejects an empty tag', () => {
    expect(tagProblem('   ', [])).toBe('Escribí una etiqueta.');
  });

  it('rejects one that is too long', () => {
    expect(tagProblem('a'.repeat(MAX_TAG_LENGTH + 1), [])).toMatch('Máximo');
    expect(tagProblem('a'.repeat(MAX_TAG_LENGTH), [])).toBeNull();
  });

  it('rejects a repeat, whatever its case or spacing', () => {
    expect(tagProblem(' CERÁMICA ', ['cerámica'])).toBe('Ya tenés esa etiqueta.');
  });

  it('rejects the tag past the limit', () => {
    const full = Array.from({ length: MAX_TAGS }, (_, index) => `t${index}`);
    expect(tagProblem('otra', full)).toMatch('hasta');
  });
});

describe('suggestTags', () => {
  const catalog = ['palta final', 'malformación', 'alfarería', 'alfombra', 'torno', 'alquiler'];

  it('suggests nothing before 3 letters', () => {
    expect(suggestTags(catalog, [], 'al')).toEqual([]);
    expect(suggestTags(catalog, [], '  al ')).toEqual([]);
  });

  it('orders starts-with, then contains, then scattered letters, each alphabetical', () => {
    expect(suggestTags(catalog, [], 'alf').map((s) => s.name)).toEqual([
      'alfarería',
      'alfombra',
      'malformación',
      'palta final',
    ]);
  });

  it('marks the matched letters', () => {
    expect(suggestTags(catalog, [], 'alf').map((s) => s.matched)).toEqual([
      [0, 1, 2],
      [0, 1, 2],
      [1, 2, 3],
      [1, 2, 6],
    ]);
  });

  it('ignores accents and case when matching', () => {
    expect(suggestTags(catalog, [], 'ALFARERIA').map((s) => s.name)).toEqual(['alfarería']);
    expect(suggestTags(['cerámica'], [], 'cera')).toEqual([
      { name: 'cerámica', matched: [0, 1, 2, 3] },
    ]);
  });

  it('skips tags the shop already has and caps at 5', () => {
    expect(suggestTags(catalog, ['alfarería'], 'alf').map((s) => s.name)).not.toContain(
      'alfarería',
    );
    const many = Array.from({ length: 9 }, (_, i) => `taller ${i}`);
    expect(suggestTags(many, [], 'tal')).toHaveLength(5);
  });
});

describe('filterByTag', () => {
  const shops = [{ tags: ['torno'] }, { tags: ['niños', 'torno'] }, { tags: [] }];

  it('keeps only the shops with the tag', () => {
    expect(filterByTag(shops, 'niños')).toEqual([shops[1]]);
  });

  it('keeps everything for the empty tag', () => {
    expect(filterByTag(shops, '')).toEqual(shops);
  });
});

describe('tagsInUse', () => {
  it('orders by how many shops use it, then by name', () => {
    const shops = [{ tags: ['torno', 'niños'] }, { tags: ['torno'] }, { tags: ['arte'] }];
    expect(tagsInUse(shops)).toEqual(['torno', 'arte', 'niños']);
  });

  it('is empty when nobody has tags', () => {
    expect(tagsInUse([{ tags: [] }])).toEqual([]);
  });
});
