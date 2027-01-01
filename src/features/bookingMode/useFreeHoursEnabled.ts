import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query/keys';
import { getSupabase, type TypedSupabaseClient } from '@/lib/supabase/client';

/** Name of a switch in app_setting (the database stores it as `feature_<name>`). */
export type Feature = 'free_hours' | 'plans';

/** Whether the database has the feature on. The database also enforces it: this only hides UI. */
export async function loadFeatureEnabled(
  client: TypedSupabaseClient,
  feature: Feature,
): Promise<boolean> {
  const { data, error } = await client.rpc('is_feature_enabled', { p_feature: feature });
  if (error) throw new Error(error.message);
  return data === true;
}

/** "Horas libres" is offered only with its switch on; while loading or if it fails, it is off. */
export function useFreeHoursEnabled(): boolean {
  const query = useQuery({
    queryKey: queryKeys.feature('free_hours'),
    queryFn: () => loadFeatureEnabled(getSupabase(), 'free_hours'),
    staleTime: 60_000,
  });
  if (query.isError) console.error('No se pudo leer el ajuste de Horas libres', query.error);
  return query.data === true;
}
