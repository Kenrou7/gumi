import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'gumi.pendingBusinessSlug';

/**
 * The business link someone opened before signing in. Sign-in can reload the page (Google), so
 * it lives in storage; once the account is ready we send them back to that business.
 */
export async function rememberPendingBusiness(slug: string): Promise<void> {
  await AsyncStorage.setItem(KEY, slug);
}

export async function takePendingBusiness(): Promise<string | null> {
  const slug = await AsyncStorage.getItem(KEY);
  if (slug !== null) await AsyncStorage.removeItem(KEY);
  return slug;
}
