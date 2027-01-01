import { readLocation, type Coordinates } from '@/features/business/locationLogic';
import { loadFeaturedSlugs } from '@/features/plans/planApi';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

/** One shop in Explorar: only what the business made public. */
export type ExploreBusiness = {
  slug: string;
  name: string;
  description: string;
  address: string;
  /** Classes in the next 7 days. */
  upcomingClasses: number;
  /** Storage path of the shop logo; null shows initials. */
  logoPath: string | null;
  /** Confirmed point of the address; null when the shop never confirmed one. */
  location: Coordinates | null;
  /** Alto plan: listed first and marked with the "Destacado" seal. */
  featured: boolean;
};

export const EXPLORE_PAGE_SIZE = 20;

/** A page of listed, active shops matching the free-text query (name or address) and the tag ('' = any). */
export async function listPublicBusinesses(
  client: TypedSupabaseClient,
  query: string,
  offset: number,
  tag = '',
): Promise<ExploreBusiness[]> {
  const { data, error } = await client.rpc('list_public_businesses', {
    p_query: query.trim(),
    p_limit: EXPLORE_PAGE_SIZE,
    p_offset: offset,
    p_tag: tag,
  });
  if (error) throw new Error(error.message);
  const featured = await featuredSlugs(
    client,
    (data ?? []).map((row) => row.slug),
  );
  return (data ?? []).map((row) => ({
    slug: row.slug,
    name: row.name,
    description: row.description ?? '',
    address: row.address ?? '',
    upcomingClasses: row.upcoming_classes,
    logoPath: row.logo_path,
    location: readLocation(row.latitude, row.longitude),
    featured: featured.has(row.slug),
  }));
}

/** A failed seal lookup must not empty Explorar: the list shows without seals and the error is logged. */
async function featuredSlugs(client: TypedSupabaseClient, slugs: string[]): Promise<Set<string>> {
  try {
    return await loadFeaturedSlugs(client, slugs);
  } catch (error) {
    console.error('No se pudo leer qué comercios son destacados', error);
    return new Set();
  }
}
