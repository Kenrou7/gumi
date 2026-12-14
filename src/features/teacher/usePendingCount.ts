import { useEffect, useState } from 'react';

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
 * Pending count for the "Mi comercio" bubble. Refetched whenever `refreshKey` changes (the
 * screen in view), so resolving a request clears it on the next move. 0 when disabled.
 */
export function usePendingCount(enabled: boolean, refreshKey: string): number {
  const userId = useUserId();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled || !userId) return;
    let cancelled = false;
    loadPendingCount(getSupabase(), userId)
      .then((value) => {
        if (!cancelled) setCount(value);
      })
      // The bubble is a hint: Solicitudes itself shows the error if loading keeps failing.
      .catch((error: unknown) => console.error('No se pudieron contar las solicitudes', error));
    return () => {
      cancelled = true;
    };
  }, [enabled, userId, refreshKey]);

  return enabled ? count : 0;
}
