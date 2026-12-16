import { FunctionsHttpError } from '@supabase/supabase-js';

import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { LocationCandidate } from './locationLogic';

type GeocodeReply =
  { found: false } | { found: true; latitude: number; longitude: number; label: string };

/**
 * Looks the address up through the Edge Function (Nominatim runs server side). Returns null when
 * nothing matches; throws when the lookup itself fails so the screen can say "probá de nuevo".
 */
export async function geocodeAddress(
  client: TypedSupabaseClient,
  address: string,
): Promise<LocationCandidate | null> {
  const { data, error } = await client.functions.invoke<GeocodeReply>('geocode-address', {
    body: { address },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = (await (error.context as Response).json().catch(() => null)) as {
        error?: unknown;
      } | null;
      if (typeof detail?.error === 'string') throw new Error(detail.error);
    }
    throw new Error(error.message);
  }
  if (!data?.found) return null;
  return { latitude: data.latitude, longitude: data.longitude, label: data.label };
}
