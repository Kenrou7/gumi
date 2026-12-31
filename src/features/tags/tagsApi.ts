import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { normalizeTag } from './tagLogic';

export type BusinessTag = { id: string; name: string };
export type CatalogTag = { name: string; businesses: number };

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** The tags of one shop, alphabetical. Only its staff can read the table. */
export async function loadBusinessTags(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<BusinessTag[]> {
  const { data, error } = await client
    .from('business_tag')
    .select('id, name')
    .eq('business_id', businessId)
    .order('name', { ascending: true });
  throwIfError(error);
  return (data ?? []).map((row) => ({ id: row.id, name: row.name }));
}

export async function addBusinessTag(
  client: TypedSupabaseClient,
  businessId: string,
  name: string,
): Promise<void> {
  const { error } = await client
    .from('business_tag')
    .insert({ business_id: businessId, name: normalizeTag(name) });
  throwIfError(error);
}

export async function removeBusinessTag(client: TypedSupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('business_tag').delete().eq('id', id);
  throwIfError(error);
}

/** The tags the listed shops use, most used first: filter options and suggestions. */
export async function loadTagCatalog(client: TypedSupabaseClient): Promise<CatalogTag[]> {
  const { data, error } = await client.rpc('list_business_tags');
  throwIfError(error);
  return (data ?? []).map((row) => ({ name: row.name, businesses: row.businesses }));
}
