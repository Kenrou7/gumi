import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';

type State<T> =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'no-business' }
  | { status: 'ready'; businessId: string; data: T };

type Loaded<T> = { businessId: string; data: T } | null;

/**
 * Loads something that belongs to the signed-in teacher's business and keeps it fresh (on
 * coming back to the screen and every few seconds while in view). `reload` refetches it now.
 * `scope` is the cache key of that data (see `queryKeys`).
 */
export function useBusinessData<T>(
  scope: (userId: string) => readonly unknown[],
  load: (businessId: string) => Promise<T>,
): {
  state: State<T>;
  reload: () => Promise<void>;
} {
  const userId = useUserId() ?? '';
  const query = useLiveQuery<Loaded<T>, readonly unknown[]>({
    queryKey: scope(userId),
    enabled: userId !== '',
    queryFn: async () => {
      const business = await loadMyBusiness(getSupabase(), userId);
      return business ? { businessId: business.id, data: await load(business.id) } : null;
    },
  });

  async function reload() {
    await query.refetch();
  }

  // A failed refresh keeps showing what was already loaded.
  if (query.data === undefined) {
    return { state: query.isError ? { status: 'failed' } : { status: 'loading' }, reload };
  }
  if (query.data === null) return { state: { status: 'no-business' }, reload };
  return { state: { status: 'ready', ...query.data }, reload };
}
