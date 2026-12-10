import { useCallback, useEffect, useState } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { getSupabase } from '@/lib/supabase/client';

type State<T> =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'no-business' }
  | { status: 'ready'; businessId: string; data: T };

/** Loads something that belongs to the signed-in teacher's business; `reload` refetches it. */
export function useBusinessData<T>(load: (businessId: string) => Promise<T>): {
  state: State<T>;
  reload: () => Promise<void>;
} {
  const userId = useUserId();
  const [state, setState] = useState<State<T>>({ status: 'loading' });

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const business = await loadMyBusiness(getSupabase(), userId);
      if (!business) return setState({ status: 'no-business' });
      setState({ status: 'ready', businessId: business.id, data: await load(business.id) });
    } catch (error) {
      console.error('No se pudo cargar el panel', error);
      setState({ status: 'failed' });
    }
  }, [userId, load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void reload();
  }, [reload]);

  return { state, reload };
}
