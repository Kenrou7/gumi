import { useEffect, useState } from 'react';

import { getSupabase } from '@/lib/supabase/client';

import { searchPhase, type SearchPhase, type SearchResult } from './addressSearchLogic';
import { suggestAddresses } from './locationApi';
import { canSuggest, type Coordinates, type LocationCandidate } from './locationLogic';

/** Wait for a pause in typing before asking: keeps lookups few (the geocoder is a shared service). */
const TYPING_PAUSE_MS = 500;

export type AddressSearch = { phase: SearchPhase; suggestions: LocationCandidate[] };

/**
 * Suggests addresses (Geoapify) for the text being typed. No search for a confirmed address, for
 * a text too short to narrow it down, or for the one just filled in from a suggestion (`picked`).
 */
export function useAddressSearch(
  address: string,
  location: Coordinates | null,
  picked: string | null,
): AddressSearch {
  const [result, setResult] = useState<SearchResult | null>(null);
  const shouldSearch = !location && canSuggest(address) && address !== picked;

  useEffect(() => {
    if (!shouldSearch) return;
    let stale = false;
    const timer = setTimeout(() => {
      suggestAddresses(getSupabase(), address.trim())
        .then((suggestions) => {
          if (!stale) setResult({ address, suggestions, failed: false });
        })
        .catch((error: unknown) => {
          console.error('No se pudo buscar la ubicación', error);
          if (!stale) setResult({ address, suggestions: [], failed: true });
        });
    }, TYPING_PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [address, shouldSearch]);

  const phase = searchPhase(address, shouldSearch, result);
  return { phase, suggestions: phase === 'results' ? (result?.suggestions ?? []) : [] };
}
