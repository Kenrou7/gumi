import type { LocationCandidate } from './locationLogic';

/** What the suggestions dropdown shows for the address being typed. */
export type SearchPhase = 'idle' | 'loading' | 'results' | 'empty' | 'error';

/** The answer the geocoder gave for one address text. */
export type SearchResult = {
  address: string;
  suggestions: LocationCandidate[];
  failed: boolean;
};

/**
 * `shouldSearch` says whether the current text deserves suggestions at all; a result only counts
 * for the text it was searched for, so while it does not match yet the search is still loading
 * (that includes the pause waiting for the teacher to stop typing).
 */
export function searchPhase(
  address: string,
  shouldSearch: boolean,
  result: SearchResult | null,
): SearchPhase {
  if (!shouldSearch) return 'idle';
  if (result?.address !== address) return 'loading';
  if (result.failed) return 'error';
  return result.suggestions.length > 0 ? 'results' : 'empty';
}

export type ArrowKey = 'ArrowDown' | 'ArrowUp';

/**
 * Moves the highlighted suggestion with the arrows, wrapping around both ends. `-1` is "none
 * highlighted": the first ArrowDown goes to the top, the first ArrowUp to the bottom.
 */
export function nextActiveIndex(current: number, key: ArrowKey, count: number): number {
  if (count === 0) return -1;
  if (key === 'ArrowDown') return current + 1 >= count ? 0 : current + 1;
  return current <= 0 ? count - 1 : current - 1;
}
