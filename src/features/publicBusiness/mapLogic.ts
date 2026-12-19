type Place = { name: string; address: string; latitude: number | null; longitude: number | null };

/** The map only makes sense with an exact point (older shops with just an address get none). */
export function hasMap({ latitude, longitude }: Pick<Place, 'latitude' | 'longitude'>): boolean {
  return latitude !== null && longitude !== null;
}

/** The `business-map` Edge Function URL; the Geoapify key stays on the server. */
export function mapImageUrl(supabaseUrl: string, slug: string, scheme: 'light' | 'dark'): string {
  const query = new URLSearchParams({ slug });
  if (scheme === 'dark') query.set('theme', 'dark');
  return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/business-map?${query}`;
}

export function mapLabel({ name, address }: Pick<Place, 'name' | 'address'>): string {
  const where = address.trim() === '' ? name : `${name}, ${address.trim()}`;
  return `Mapa: ${where}. Tocá para ver cómo llegar`;
}
