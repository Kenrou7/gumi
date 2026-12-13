export type ExploreFilter = 'all' | 'mine';

export type FilterOption = { id: ExploreFilter; label: string };

/** Filters Explorar offers. "Mis comercios" needs a session; more criteria will be added here. */
export function filterOptions(signedIn: boolean): FilterOption[] {
  const options: FilterOption[] = [{ id: 'all', label: 'Todos' }];
  if (signedIn) options.push({ id: 'mine', label: 'Mis comercios' });
  return options;
}
