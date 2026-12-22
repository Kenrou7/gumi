import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { Coordinates } from './locationLogic';

/** The image as a data URI: an <img> can't send the session, so the app fetches it and hands it over. */
function toDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen del mapa'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Asks `business-map` (POST, needs a session) for the map of a point that isn't saved yet.
 * Plain `fetch` rather than `functions.invoke`: invoke reads any image response as text, which
 * corrupts the bytes. Throws when it fails so the screen can say why instead of hiding the map.
 */
export async function fetchMapPreview(
  client: TypedSupabaseClient,
  point: Coordinates,
  scheme: 'light' | 'dark',
): Promise<string> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) throw new Error('Falta la configuración de Supabase');
  const { data: session } = await client.auth.getSession();
  const token = session.session?.access_token;
  if (!token) throw new Error('not_authenticated');

  const response = await fetch(`${base.replace(/\/$/, '')}/functions/v1/business-map`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...point, theme: scheme }),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null)) as { error?: unknown } | null;
    throw new Error(typeof detail?.error === 'string' ? detail.error : `HTTP ${response.status}`);
  }
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('map_unavailable');
  return toDataUri(blob);
}
