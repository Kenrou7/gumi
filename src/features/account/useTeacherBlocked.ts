import { useQuery } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { usePrefsVersion } from '@/lib/prefsChanged';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';

import { isBlockedByBusiness } from './accountLogic';

/**
 * True while a teacher still has an active business (so deactivating or deleting the account has
 * to wait for pausing it). Stays true while loading or if the read fails: the server enforces it too.
 */
export function useTeacherBlocked(isTeacher: boolean): boolean {
  const userId = useUserId() ?? '';
  // Perfil stays mounted while the teacher pauses the business in another tab: the version in
  // the key makes the read start again on change.
  const version = usePrefsVersion();
  const { data } = useQuery({
    queryKey: [...queryKeys.myBusiness(userId), version],
    enabled: isTeacher && userId !== '',
    queryFn: () => loadMyBusiness(getSupabase(), userId),
  });
  return isBlockedByBusiness(isTeacher, data ?? null);
}
