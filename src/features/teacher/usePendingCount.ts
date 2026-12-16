import { useQuery } from '@tanstack/react-query';

import { LIVE_REFETCH_INTERVAL_MS } from '@/lib/query/config';
import { queryKeys } from '@/lib/query/keys';
import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { loadPendingPayments } from '@/features/checkout/checkoutApi';
import { getSupabase, type TypedSupabaseClient } from '@/lib/supabase/client';

import { loadPendingRequests } from './teacherApi';

/** Everything waiting on the teacher in Solicitudes: bookings without a pack and payments. */
export async function loadPendingCount(
  client: TypedSupabaseClient,
  userId: string,
): Promise<number> {
  const business = await loadMyBusiness(client, userId);
  if (!business) return 0;
  const [requests, payments] = await Promise.all([
    loadPendingRequests(client, business.id),
    loadPendingPayments(client, business.id),
  ]);
  return requests.length + payments.length;
}

/**
 * Pending count for the "Mi comercio" bubble. The bar is always in view, so it re-reads every
 * few seconds and whenever a booking action invalidates it. 0 when disabled or unknown yet
 * (the bubble is a hint: Solicitudes itself shows the error if loading keeps failing).
 */
export function usePendingCount(enabled: boolean): number {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: queryKeys.pendingCount(userId ?? ''),
    enabled: enabled && userId !== null,
    refetchInterval: LIVE_REFETCH_INTERVAL_MS,
    queryFn: () => loadPendingCount(getSupabase(), userId ?? ''),
  });
  return enabled ? (data ?? 0) : 0;
}
