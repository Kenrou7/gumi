import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'gumi.pendingBusinessSlug';

/** The business page someone was on, and the class they tapped "Reservar" on, if any. */
export type PendingBooking = { slug: string; sessionId: string | null };

/**
 * What someone tried to book before signing in. Sign-in can reload the page (Google), so it
 * lives in storage; once the account is ready we send them back and finish that booking.
 */
export async function rememberPendingBooking(pending: PendingBooking): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(pending));
}

export async function takePendingBooking(): Promise<PendingBooking | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw !== null) await AsyncStorage.removeItem(KEY);
  return parsePendingBooking(raw);
}

/** Reads what was stored; earlier versions saved only the slug as plain text. */
export function parsePendingBooking(raw: string | null): PendingBooking | null {
  if (raw === null || raw === '') return null;
  if (!raw.startsWith('{')) return { slug: raw, sessionId: null };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    // A broken leftover must not block sign-in: drop it and just go home.
    console.warn('Reserva pendiente ilegible', error);
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { slug, sessionId } = value as Record<string, unknown>;
  if (typeof slug !== 'string' || slug === '') return null;
  return { slug, sessionId: typeof sessionId === 'string' ? sessionId : null };
}
