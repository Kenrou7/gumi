import AsyncStorage from '@react-native-async-storage/async-storage';

/** `system` follows the device's "reduce motion"; the other two force it either way. */
export type MotionPreference = 'system' | 'reduce' | 'full';

export const DEFAULT_MOTION: MotionPreference = 'system';

/** Per device (AsyncStorage is device-local), like the appearance. */
export const MOTION_KEY = 'gumi.motion';

export const MOTION_OPTIONS: { value: MotionPreference; label: string }[] = [
  { value: 'system', label: 'Según el sistema' },
  { value: 'reduce', label: 'Menos' },
  { value: 'full', label: 'Todas' },
];

export function parseMotion(raw: string | null): MotionPreference | null {
  return raw === 'system' || raw === 'reduce' || raw === 'full' ? raw : null;
}

/** True when animations should be skipped; a device that reports nothing counts as "full". */
export function resolveReducedMotion(
  preference: MotionPreference,
  system: boolean | null | undefined,
): boolean {
  if (preference === 'system') return system === true;
  return preference === 'reduce';
}

export async function loadMotion(): Promise<MotionPreference> {
  return parseMotion(await AsyncStorage.getItem(MOTION_KEY)) ?? DEFAULT_MOTION;
}

export async function saveMotion(preference: MotionPreference): Promise<void> {
  await AsyncStorage.setItem(MOTION_KEY, preference);
}
