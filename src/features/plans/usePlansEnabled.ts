import { useQuery } from '@tanstack/react-query';

import { loadFeatureEnabled } from '@/features/bookingMode/useFreeHoursEnabled';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';

/** Whether plans and the premium trial are on. Loading or failing counts as off. */
export function usePlansEnabled(): boolean {
  const query = useQuery({
    queryKey: queryKeys.feature('plans'),
    queryFn: () => loadFeatureEnabled(getSupabase(), 'plans'),
    staleTime: 60_000,
  });
  if (query.isError) console.error('No se pudo leer el ajuste de planes', query.error);
  return query.data === true;
}
