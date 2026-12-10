import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { PublicSession } from './weekView';

export type PublicBusiness = {
  name: string;
  address: string;
  contactPhone: string;
  description: string;
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** The shop behind a link, or null when the slug doesn't exist. Works without a session. */
export async function loadPublicBusiness(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PublicBusiness | null> {
  const { data, error } = await client.rpc('get_public_business', { p_slug: slug });
  throwIfError(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    name: row.name,
    address: row.address ?? '',
    contactPhone: row.contact_phone ?? '',
    description: row.description ?? '',
  };
}

/** Next two weeks of classes with free spots. Works without a session. */
export async function loadPublicSchedule(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PublicSession[]> {
  const { data, error } = await client.rpc('get_public_schedule', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.session_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    spotsLeft: row.spots_left,
    cancelled: row.cancelled,
    bookedByMe: row.booked_by_me,
  }));
}

/** Makes the signed-in person a student of the business (idempotent). */
export async function joinBusiness(client: TypedSupabaseClient, slug: string): Promise<void> {
  const { error } = await client.rpc('join_business', { p_slug: slug });
  throwIfError(error);
}
