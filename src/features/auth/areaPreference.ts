import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseArea, type Role } from './accessState';

const keyFor = (userId: string) => `gumi.area.${userId}`;

/** The side of the app (teacher or student) this account used last; null if never chosen. */
export async function loadRememberedArea(userId: string): Promise<Role | null> {
  return parseArea(await AsyncStorage.getItem(keyFor(userId)));
}

export async function rememberArea(userId: string, area: Role): Promise<void> {
  await AsyncStorage.setItem(keyFor(userId), area);
}
