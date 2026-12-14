import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ColorScheme } from './tokens';

export type AppearancePreference = 'light' | 'dark' | 'system';

export const DEFAULT_APPEARANCE: AppearancePreference = 'system';

/** Per device (AsyncStorage is device-local), not per account. */
export const APPEARANCE_KEY = 'gumi.appearance';

export const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'Según el sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export function parseAppearance(raw: string | null): AppearancePreference | null {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null;
}

/** `system` follows the device; a device that reports nothing counts as light. */
export function resolveScheme(
  preference: AppearancePreference,
  system: ColorScheme | null | undefined,
): ColorScheme {
  if (preference === 'system') return system === 'dark' ? 'dark' : 'light';
  return preference;
}

export async function loadAppearance(): Promise<AppearancePreference> {
  return parseAppearance(await AsyncStorage.getItem(APPEARANCE_KEY)) ?? DEFAULT_APPEARANCE;
}

export async function saveAppearance(preference: AppearancePreference): Promise<void> {
  await AsyncStorage.setItem(APPEARANCE_KEY, preference);
}
