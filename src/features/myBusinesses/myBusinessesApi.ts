import { readLocation } from '@/features/business/locationLogic';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { CreditEntry, MyBusiness } from './myBusinessesLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadMyBusinesses(client: TypedSupabaseClient): Promise<MyBusiness[]> {
  const { data, error } = await client.rpc('get_my_businesses');
  throwIfError(error);
  return (data ?? []).map((row) => ({
    businessId: row.business_id,
    slug: row.slug,
    name: row.name,
    credits: row.credits,
    upcomingBookings: row.upcoming_bookings,
    hasPrices: row.has_prices,
    logoPath: row.logo_path,
    address: row.address,
    location: readLocation(row.latitude, row.longitude),
    nextExpiry: row.next_expiry,
    tags: row.tags ?? [],
  }));
}

export async function loadCreditHistory(
  client: TypedSupabaseClient,
  slug: string,
): Promise<CreditEntry[]> {
  const { data, error } = await client.rpc('get_my_credit_history', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    entryId: row.entry_id,
    createdAt: row.created_at,
    delta: row.delta,
    reason: row.reason,
    note: row.note,
    sessionTitle: row.session_title,
  }));
}

export async function leaveBusiness(client: TypedSupabaseClient, slug: string): Promise<void> {
  const { error } = await client.rpc('leave_business', { p_slug: slug });
  throwIfError(error);
}
