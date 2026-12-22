import { FunctionsHttpError } from '@supabase/supabase-js';

import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { toLocationCandidate, type LocationCandidate, type RawSuggestion } from './locationLogic';

/**
 * Asks the Edge Function (the geocoder runs server side) for address suggestions. Returns an empty list
 * when nothing matches; throws when the lookup itself fails so the screen can say "probá de nuevo".
 */
export async function suggestAddresses(
  client: TypedSupabaseClient,
  address: string,
): Promise<LocationCandidate[]> {
  const { data, error } = await client.functions.invoke<{ suggestions: RawSuggestion[] }>(
    'geocode-address',
    { body: { address } },
  );
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = (await (error.context as Response).json().catch(() => null)) as {
        error?: unknown;
      } | null;
      if (typeof detail?.error === 'string') throw new Error(detail.error);
    }
    throw new Error(error.message);
  }
  return (data?.suggestions ?? []).map(toLocationCandidate);
}
