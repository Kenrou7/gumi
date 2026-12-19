import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { Coordinates } from '@/features/business/locationLogic';
import { sortByDistance } from '@/features/nearby/nearbyLogic';
import { notifyPrefsChanged, usePrefsVersion } from '@/lib/prefsChanged';

import type { MyBusiness } from './myBusinessesLogic';

export type SortField = 'credits' | 'name' | 'nearest';
export type SortDirection = 'asc' | 'desc';
export type MyBusinessesSort = { field: SortField; direction: SortDirection };

export const DEFAULT_SORT: MyBusinessesSort = { field: 'credits', direction: 'desc' };

export const SORT_FIELDS: { id: SortField; label: string }[] = [
  { id: 'credits', label: 'Créditos' },
  { id: 'name', label: 'Nombre' },
  { id: 'nearest', label: 'Más cerca' },
];

/** Per device (AsyncStorage is device-local), like the other display settings. */
export const MY_BUSINESSES_SORT_KEY = 'gumi.myBusinessesSort';

// Values saved by the first version of the selector (a single "most/least credits" choice).
const LEGACY: Record<string, MyBusinessesSort> = {
  most_credits: { field: 'credits', direction: 'desc' },
  least_credits: { field: 'credits', direction: 'asc' },
  name: { field: 'name', direction: 'asc' },
};

export function serializeSort(sort: MyBusinessesSort): string {
  return JSON.stringify(sort);
}

export function parseSort(raw: string | null): MyBusinessesSort | null {
  if (raw === null) return null;
  if (Object.hasOwn(LEGACY, raw)) return LEGACY[raw] ?? null;
  try {
    const parsed = JSON.parse(raw) as Partial<MyBusinessesSort> | null;
    const field = SORT_FIELDS.find((option) => option.id === parsed?.field)?.id;
    const direction = parsed?.direction;
    return field && (direction === 'asc' || direction === 'desc') ? { field, direction } : null;
  } catch {
    return null;
  }
}

/** Natural direction when switching field: most credits first, names from A to Z. */
export function defaultDirection(field: SortField): SortDirection {
  return field === 'credits' ? 'desc' : 'asc';
}

export function toggleDirection(direction: SortDirection): SortDirection {
  return direction === 'asc' ? 'desc' : 'asc';
}

/** Spoken/hover text for the direction button: the current order, in the field's own words. */
export function directionLabel({ field, direction }: MyBusinessesSort): string {
  let current: string;
  if (field === 'credits') {
    current = direction === 'desc' ? 'más créditos primero' : 'menos créditos primero';
  } else if (field === 'nearest') {
    current = direction === 'asc' ? 'los más cercanos primero' : 'los más lejanos primero';
  } else {
    current = direction === 'asc' ? 'de la A a la Z' : 'de la Z a la A';
  }
  return `Orden: ${current}. Tocá para invertir`;
}

function byName(a: MyBusiness, b: MyBusiness): number {
  return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
}

/**
 * Sorted copy; ties on credits (including everyone at 0) always fall back to the name A–Z.
 * "Más cerca" needs where the person is: without it the list stays by name.
 */
export function sortMyBusinesses(
  businesses: MyBusiness[],
  { field, direction }: MyBusinessesSort,
  origin: Coordinates | null = null,
): MyBusiness[] {
  if (field === 'nearest') {
    const byNameFirst = [...businesses].sort(byName);
    return origin ? sortByDistance(byNameFirst, origin, direction) : byNameFirst;
  }
  const sign = direction === 'asc' ? 1 : -1;
  const compare =
    field === 'credits'
      ? (a: MyBusiness, b: MyBusiness) => sign * (a.credits - b.credits) || byName(a, b)
      : (a: MyBusiness, b: MyBusiness) => sign * byName(a, b);
  return [...businesses].sort(compare);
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
    AsyncStorage.setItem(MY_BUSINESSES_SORT_KEY, serializeSort(next))
      .then(notifyPrefsChanged)
      .catch((error: unknown) => console.error('No se pudo guardar el orden de comercios', error));
  }, []);

  return [sort, choose];
}
