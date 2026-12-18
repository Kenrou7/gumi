import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { ReadinessFacts } from './readinessLogic';

type CountResult = { count: number | null; error: { message: string } | null };

async function exists(query: PromiseLike<CountResult>): Promise<boolean> {
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

/** The three things a shop needs to open reservations; the teacher's own RLS lets them read all. */
export async function loadReadiness(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<ReadinessFacts> {
  const [hasClasses, hasPrice, hasPayment] = await Promise.all([
    exists(
      client
        .from('class_template')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .eq('active', true),
    ),
    exists(
      client
        .from('price_option')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .eq('active', true),
    ),
    exists(
      client
        .from('payment_info')
        .select('business_id', { count: 'exact', head: true })
        .eq('business_id', businessId),
    ),
  ]);
  return { hasClasses, hasPrice, hasPayment };
}
