import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

import type { MyBusiness } from './myBusinessesLogic';

/** Add 'nearest' here when the distance card lands: only this list, the sorter and the label. */
export type MyBusinessesSort = 'most_credits' | 'least_credits' | 'name';

export const DEFAULT_SORT: MyBusinessesSort = 'most_credits';

export const SORT_OPTIONS: { id: MyBusinessesSort; label: string }[] = [
  { id: 'most_credits', label: 'Más créditos' },
  { id: 'least_credits', label: 'Menos créditos' },
  { id: 'name', label: 'Nombre' },
];

/** Per device (AsyncStorage is device-local), like the other display settings. */
export const MY_BUSINESSES_SORT_KEY = 'gumi.myBusinessesSort';

export function parseSort(raw: string | null): MyBusinessesSort | null {
  return SORT_OPTIONS.find((option) => option.id === raw)?.id ?? null;
}

function byName(a: MyBusiness, b: MyBusiness): number {
  return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
}

/** Sorted copy; ties on credits (including everyone at 0) fall back to the name. */
export function sortMyBusinesses(businesses: MyBusiness[], sort: MyBusinessesSort): MyBusiness[] {
  const compare: Record<MyBusinessesSort, (a: MyBusiness, b: MyBusiness) => number> = {
    most_credits: (a, b) => b.credits - a.credits || byName(a, b),
    least_credits: (a, b) => a.credits - b.credits || byName(a, b),
    name: byName,
  };
  return [...businesses].sort(compare[sort]);
}

/** The remembered order and a setter that saves it and tells the open screens. */
export function useMyBusinessesSort(): [MyBusinessesSort, (sort: MyBusinessesSort) => void] {
  const version = usePrefsVersion();
  const [sort, setSort] = useState<MyBusinessesSort>(DEFAULT_SORT);

  useEffect(() => {
    AsyncStorage.getItem(MY_BUSINESSES_SORT_KEY)
      .then((raw) => setSort(parseSort(raw) ?? DEFAULT_SORT))
      .catch((error: unknown) => console.error('No se pudo leer el orden de comercios', error));
  }, [version]);

  const choose = useCallback((next: MyBusinessesSort) => {
    setSort(next);
    AsyncStorage.setItem(MY_BUSINESSES_SORT_KEY, next)
      .then(notifyPrefsChanged)
      .catch((error: unknown) => console.error('No se pudo guardar el orden de comercios', error));
  }, []);

  return [sort, choose];
}
