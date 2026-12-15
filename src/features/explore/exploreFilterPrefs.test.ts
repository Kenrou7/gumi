import { initialFilter, parseExploreFilter } from './exploreFilterPrefs';

describe('initialFilter', () => {
  it('opens on my shops when there are some and nothing was chosen', () => {
    expect(initialFilter(null, true, true)).toBe('mine');
  });

  it('opens on all when I have no shops and nothing was chosen', () => {
    expect(initialFilter(null, false, true)).toBe('all');
  });

  it('respects the remembered choice over the shop count', () => {
    expect(initialFilter('all', true, true)).toBe('all');
    expect(initialFilter('mine', false, true)).toBe('mine');
  });

  it('is always all without a session', () => {
    expect(initialFilter('mine', true, false)).toBe('all');
  });
});

describe('parseExploreFilter', () => {
  it('accepts the two filters and ignores anything else', () => {
    expect(parseExploreFilter('mine')).toBe('mine');
    expect(parseExploreFilter('all')).toBe('all');
    expect(parseExploreFilter('x')).toBeNull();
    expect(parseExploreFilter(null)).toBeNull();
  });
});
