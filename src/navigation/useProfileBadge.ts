import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { loadProfileBadge, type ProfileBadge } from '@/features/account/accountApi';
import { useUserId } from '@/features/auth/AuthProvider';
import { queryKeys } from '@/lib/query/keys';
import { getSupabase } from '@/lib/supabase/client';

const EMPTY: ProfileBadge = { fullName: '', avatarPath: null };

/**
 * Name and photo for the bar's Perfil item. Read again on leaving Perfil (`onProfile` flips),
 * where a new photo or name gets saved. If the read fails the item still works: it shows the
 * generic person icon.
 */
export function useProfileBadge(onProfile: boolean): ProfileBadge {
  const userId = useUserId() ?? '';
  const { data, refetch } = useQuery({
    queryKey: queryKeys.profileBadge(userId),
    enabled: userId !== '',
    queryFn: () => loadProfileBadge(getSupabase(), userId),
  });

  useEffect(() => {
    if (!onProfile && userId !== '') void refetch();
  }, [onProfile, userId, refetch]);

  return data ?? EMPTY;
}
