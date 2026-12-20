import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'gumi.wantsToTeach';

/**
 * Someone answered "dar clases" at sign-up. The answer has to outlive the profile save (which
 * re-renders the whole navigator), so it waits in storage until the gate sends them to create
 * their business.
 */
export async function rememberTeachIntent(wantsToTeach: boolean): Promise<void> {
  if (wantsToTeach) await AsyncStorage.setItem(KEY, '1');
  else await AsyncStorage.removeItem(KEY);
}

/** Reads and clears the answer: it applies only to the first arrival after sign-up. */
export async function takeTeachIntent(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw !== null) await AsyncStorage.removeItem(KEY);
  return raw === '1';
}
