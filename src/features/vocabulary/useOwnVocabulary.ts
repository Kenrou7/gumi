import { useQuery } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { getSupabase } from '@/lib/supabase/client';

import type { BusinessVocabulary } from './businessVocabulary';
import { useBusinessVocabulary } from './useBusinessVocabulary';

/**
 * The words of the signed-in teacher's own business, for the screens of that business (prices,
 * packs, agenda, notices) that do not already know its id. Neutral words until they load; with
 * `enabled` false (an account without a business) nothing is fetched.
 */
export function useOwnVocabulary(enabled = true): BusinessVocabulary {
  const userId = useUserId();
  const { data: businessId } = useQuery({
    queryKey: ['account', userId ?? 'anonymous', 'vocabulary-own-business'],
    enabled: enabled && userId !== null,
    // No business yet is not worth remembering: the account may create one at any moment, and
    // the screens that were already open must pick it up.
    staleTime: (query) => (query.state.data ? 60_000 : 0),
    queryFn: async () => (await loadMyBusiness(getSupabase(), userId ?? ''))?.id ?? null,
  });
  return useBusinessVocabulary(businessId);
}
