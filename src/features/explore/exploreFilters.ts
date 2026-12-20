export type ExploreFilter = 'all' | 'mine';

export type FilterOption = { id: ExploreFilter; label: string };

/**
 * Filters Explorar offers, in display order. "Mis comercios" needs a session and goes first; which
 * one opens is decided by `initialFilter` (someone without shops opens on "Todos").
 */
export function filterOptions(signedIn: boolean): FilterOption[] {
  const all: FilterOption = { id: 'all', label: 'Todos' };
  return signedIn ? [{ id: 'mine', label: 'Mis comercios' }, all] : [all];
}
