import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { LIVE_REFETCH_INTERVAL_MS } from '@/lib/query/config';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';

import { loadReadiness } from './readinessApi';
import type { ReadinessFacts } from './readinessLogic';

/**
 * What the teacher's shop still needs to open reservations; undefined while unknown (or when
 * disabled). Shared by the agenda checklist, the forms' hints and the bar's bubble.
 */
export function useReadiness(enabled: boolean): ReadinessFacts | undefined {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: queryKeys.readiness(userId ?? ''),
    enabled: enabled && userId !== null,
    refetchInterval: LIVE_REFETCH_INTERVAL_MS,
    queryFn: async () => {
      const business = await loadMyBusiness(getSupabase(), userId ?? '');
      return business ? loadReadiness(getSupabase(), business.id) : null;
    },
  });
  return enabled ? (data ?? undefined) : undefined;
}

/** Call after saving prices, payment data or classes so every view updates at once. */
export function useRefreshReadiness(): () => Promise<void> {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.readiness(userId ?? '') });
}
