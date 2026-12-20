import { nextActiveIndex, searchPhase, type SearchResult } from './addressSearchLogic';

const CANDIDATE = { label: 'Montes de Oca 900, Barracas', latitude: -34.64, longitude: -58.38 };
const found = (address: string, suggestions = [CANDIDATE]): SearchResult => ({
  address,
  suggestions,
  failed: false,
});

describe('searchPhase', () => {
  it('is idle when the text does not deserve a search', () => {
    expect(searchPhase('Montes de Oca', false, found('Montes de Oca'))).toBe('idle');
  });

  it('is loading until there is a result for this very text', () => {
    expect(searchPhase('Montes de Oca', true, null)).toBe('loading');
    expect(searchPhase('Montes de Oca 9', true, found('Montes de Oca'))).toBe('loading');
  });

  it('shows the results, an empty answer or a failure', () => {
    expect(searchPhase('Montes', true, found('Montes'))).toBe('results');
    expect(searchPhase('Montes', true, found('Montes', []))).toBe('empty');
    expect(searchPhase('Montes', true, { address: 'Montes', suggestions: [], failed: true })).toBe(
      'error',
    );
  });
});

describe('nextActiveIndex', () => {
  it('goes down from none to the first and wraps at the end', () => {
    expect(nextActiveIndex(-1, 'ArrowDown', 3)).toBe(0);
    expect(nextActiveIndex(1, 'ArrowDown', 3)).toBe(2);
    expect(nextActiveIndex(2, 'ArrowDown', 3)).toBe(0);
  });

  it('goes up from none to the last and wraps at the top', () => {
    expect(nextActiveIndex(-1, 'ArrowUp', 3)).toBe(2);
    expect(nextActiveIndex(2, 'ArrowUp', 3)).toBe(1);
    expect(nextActiveIndex(0, 'ArrowUp', 3)).toBe(2);
  });

  it('highlights nothing when there are no suggestions', () => {
    expect(nextActiveIndex(-1, 'ArrowDown', 0)).toBe(-1);
    expect(nextActiveIndex(0, 'ArrowUp', 0)).toBe(-1);
  });
});
