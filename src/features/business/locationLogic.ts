/** A confirmed point for the business address (5 decimals ≈ 1 m, what the database keeps). */
export type Coordinates = { latitude: number; longitude: number };

/** What the geocoder found for an address, waiting for the teacher to confirm it. */
export type LocationCandidate = Coordinates & { label: string };

/** Coordinates belong to one address text: editing the address drops them until re-confirmed. */
export function locationAfterAddressEdit(
  previousAddress: string,
  nextAddress: string,
  location: Coordinates | null,
): Coordinates | null {
  if (nextAddress.trim() === previousAddress.trim()) return location;
  return null;
}

export type LocationStatus = 'no-address' | 'confirmed' | 'pending';

/** Which state the location field shows for the current address and saved point. */
export function locationStatus(address: string, location: Coordinates | null): LocationStatus {
  if (address.trim().length === 0) return 'no-address';
  return location ? 'confirmed' : 'pending';
}

/** Shortest text worth a lookup: fewer letters match half the country. */
export const MIN_SEARCH_LENGTH = 4;

export function canSuggest(address: string): boolean {
  return address.trim().length >= MIN_SEARCH_LENGTH;
}

/** A suggestion as the Edge Function returns it (pieces of the address, not yet a sentence). */
export type RawSuggestion = Coordinates & {
  name?: string | null;
  street?: string | null;
  housenumber?: string | null;
  city?: string | null;
  state?: string | null;
};

/** "Avenida Montes de Oca 900, Buenos Aires, CABA": what the teacher reads and what gets saved. */
export function toLocationCandidate(raw: RawSuggestion): LocationCandidate {
  const street = [raw.street ?? raw.name, raw.street ? raw.housenumber : null]
    .filter(Boolean)
    .join(' ');
  const label = [street, raw.city, raw.state].filter(Boolean).join(', ');
  return { latitude: raw.latitude, longitude: raw.longitude, label };
}

/** Reads the columns as a pair; the database guarantees both or none. */
export function readLocation(
  latitude: number | null,
  longitude: number | null,
): Coordinates | null {
  if (latitude === null || longitude === null) return null;
  return { latitude, longitude };
}
