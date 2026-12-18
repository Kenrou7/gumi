import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';

import { suggestAddresses } from './locationApi';
import {
  canSuggest,
  locationStatus,
  type Coordinates,
  type LocationCandidate,
} from './locationLogic';

type Props = {
  address: string;
  location: Coordinates | null;
  /** The teacher picked a suggestion: its text becomes the address and its point the location. */
  onPick: (address: string, location: Coordinates) => void;
};

/** Wait for a pause in typing before asking: keeps lookups few (the geocoder is a shared service). */
const TYPING_PAUSE_MS = 500;

type SearchResult = { address: string; suggestions: LocationCandidate[]; message: string | null };

const NOT_FOUND = 'No encontramos esa dirección. Probá sumando la ciudad.';
const LOOKUP_FAILED = 'No pudimos buscar sugerencias. Probá de nuevo en un rato.';

/**
 * Under the address: suggests matching addresses while typing (Geoapify) and saves the point of the
 * one picked. An address typed by hand without picking has no location (no distance for students).
 */
export function LocationField({ address, location, onPick }: Props) {
  // Results belong to the text they were searched for: once the address changes they stop showing.
  const [result, setResult] = useState<SearchResult | null>(null);
  // The address just filled in from a suggestion: no need to search for it again.
  const picked = useRef<string | null>(null);
  const status = locationStatus(address, location);

  useEffect(() => {
    if (location || !canSuggest(address) || address === picked.current) return;
    let stale = false;
    const timer = setTimeout(() => {
      suggestAddresses(getSupabase(), address.trim())
        .then((found) => {
          if (stale) return;
          setResult({
            address,
            suggestions: found,
            message: found.length === 0 ? NOT_FOUND : null,
          });
        })
        .catch((error: unknown) => {
          console.error('No se pudo buscar la ubicación', error);
          if (!stale) setResult({ address, suggestions: [], message: LOOKUP_FAILED });
        });
    }, TYPING_PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [address, location]);

  if (status === 'no-address') return null;
  const current = result?.address === address ? result : null;
  const suggestions = current?.suggestions ?? [];
  const message = current?.message ?? null;

  function pick(candidate: LocationCandidate) {
    picked.current = candidate.label;
    onPick(candidate.label, { latitude: candidate.latitude, longitude: candidate.longitude });
  }

  return (
    <View className="gap-1 self-stretch">
      {suggestions.length > 0 ? (
        <View accessibilityLabel="Sugerencias de dirección" className="self-stretch">
          {suggestions.map((candidate) => (
            <Pressable
              key={`${candidate.label}-${candidate.latitude}-${candidate.longitude}`}
              accessibilityRole="button"
              accessibilityLabel={`Usar la dirección ${candidate.label}`}
              onPress={() => pick(candidate)}
              className="min-h-touch justify-center border-b border-hairline px-1 py-2"
            >
              <Text className="font-body text-body text-ink">{candidate.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text className="font-body text-caption text-inkSoft">
        {status === 'confirmed'
          ? 'Ubicación confirmada.'
          : 'Sin ubicación: elegí una sugerencia para mostrar la distancia a tus alumnos.'}
      </Text>
      {message ? <Text className="font-body text-caption text-ink">{message}</Text> : null}
    </View>
  );
}
