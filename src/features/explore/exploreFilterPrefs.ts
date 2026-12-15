import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import { getSupabase } from '@/lib/supabase/client';

import type { ExploreFilter } from './exploreFilters';

/** Per device (AsyncStorage is device-local), like the other display settings. */
export const EXPLORE_FILTER_KEY = 'gumi.exploreFilter';

export function parseExploreFilter(raw: string | null): ExploreFilter | null {
  return raw === 'all' || raw === 'mine' ? raw : null;
}

/**
 * Which filter Comercios opens on: the last one chosen on this device; without one, "Mis
 * comercios" if the person has any and "Todos" if not. Without a session it is always "Todos".
 */
export function initialFilter(
  stored: ExploreFilter | null,
  hasBusinesses: boolean,
  signedIn: boolean,
): ExploreFilter {
  if (!signedIn) return 'all';
  return stored ?? (hasBusinesses ? 'mine' : 'all');
}

async function resolveInitialFilter(): Promise<ExploreFilter> {
  const stored = parseExploreFilter(await AsyncStorage.getItem(EXPLORE_FILTER_KEY));
  // The shop count only matters when nothing was chosen yet.
  const hasBusinesses =
    stored === null ? (await loadMyBusinesses(getSupabase())).length > 0 : false;
  return initialFilter(stored, hasBusinesses, true);
}

/** The active filter (null while the first one is being worked out) and a setter that remembers. */
export function useExploreFilter(
  signedIn: boolean,
): [ExploreFilter | null, (filter: ExploreFilter) => void] {
  const [filter, setFilter] = useState<ExploreFilter | null>(signedIn ? null : 'all');

  useEffect(() => {
    if (!signedIn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- session changed
      setFilter('all');
      return;
    }
    let stale = false;
    resolveInitialFilter()
      .then((resolved) => {
        if (!stale) setFilter((current) => current ?? resolved);
      })
      .catch((error: unknown) => {
        console.error('No se pudo elegir el filtro de comercios', error);
        if (!stale) setFilter((current) => current ?? 'all');
      });
    return () => {
      stale = true;
    };
  }, [signedIn]);

  const choose = useCallback((next: ExploreFilter) => {
    setFilter(next);
    AsyncStorage.setItem(EXPLORE_FILTER_KEY, next).catch((error: unknown) =>
      console.error('No se pudo guardar el filtro de comercios', error),
    );
  }, []);

  return [filter, choose];
}
