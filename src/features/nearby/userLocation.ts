import * as ExpoLocation from 'expo-location';
import { useSyncExternalStore } from 'react';

import type { Coordinates } from '@/features/business/locationLogic';

/**
 * Where the person is, kept only in memory on this device: never saved, never sent to the server
 * (distances are worked out here). It is asked for on a tap and forgotten when the app closes.
 */
export type UserLocationState = {
  location: Coordinates | null;
  status: 'idle' | 'asking' | 'denied' | 'unavailable';
};

export type Locator = () => Promise<Coordinates | 'denied'>;

/** Asks the browser/system; "denied" when the person refuses (or had refused before). */
export const deviceLocator: Locator = async () => {
  const permission = await ExpoLocation.requestForegroundPermissionsAsync();
  if (!permission.granted) return 'denied';
  const position = await ExpoLocation.getCurrentPositionAsync({
    accuracy: ExpoLocation.Accuracy.Balanced,
  });
  return { latitude: position.coords.latitude, longitude: position.coords.longitude };
};

let state: UserLocationState = { location: null, status: 'idle' };
const listeners = new Set<() => void>();

function setState(next: UserLocationState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Back to "never asked" (used by tests). */
export function resetUserLocation(): void {
  setState({ location: null, status: 'idle' });
}

export async function requestUserLocation(locate: Locator = deviceLocator): Promise<void> {
  if (state.status === 'asking') return;
  setState({ ...state, status: 'asking' });
  try {
    const found = await locate();
    setState(
      found === 'denied'
        ? { location: null, status: 'denied' }
        : { location: found, status: 'idle' },
    );
  } catch (error) {
    console.error('No se pudo obtener la ubicación', error);
    setState({ location: null, status: 'unavailable' });
  }
}

export function getUserLocationState(): UserLocationState {
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUserLocation(): UserLocationState & { request: () => void } {
  const current = useSyncExternalStore(subscribe, getUserLocationState, getUserLocationState);
  return { ...current, request: () => void requestUserLocation() };
}
