import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';

import { loadPlanStatus, type PlanStatus } from './planApi';

/**
 * Plan of the business for its staff. Null while loading, when the switch is off or if it fails:
 * the plan is never shown unless the database says so.
 */
export function usePlanStatus(businessId: string | undefined): {
  status: PlanStatus | null;
  refresh: () => Promise<void>;
} {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.planStatus(userId ?? '', businessId ?? ''),
    enabled: userId !== null && businessId !== undefined,
    queryFn: () => loadPlanStatus(getSupabase(), businessId ?? ''),
    staleTime: 30_000,
  });
  if (query.isError) console.error('No se pudo leer el plan del comercio', query.error);

  const refresh = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.planStatus(userId ?? '', businessId ?? ''),
      }),
    [queryClient, userId, businessId],
  );
  const status = query.data?.enabled ? query.data : null;
  return { status, refresh };
}
