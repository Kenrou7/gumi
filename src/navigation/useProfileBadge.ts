import { useEffect, useState } from 'react';

import { loadProfileBadge, type ProfileBadge } from '@/features/account/accountApi';
import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';

const EMPTY: ProfileBadge = { fullName: '', avatarPath: null };

/**
 * Name and photo for the bar's Perfil item. Read again on leaving Perfil (`onProfile` flips),
 * where a new photo or name gets saved.
 */
export function useProfileBadge(onProfile: boolean): ProfileBadge {
  const userId = useUserId();
  const [badge, setBadge] = useState<ProfileBadge>(EMPTY);

  useEffect(() => {
    if (!userId || onProfile) return;
    let cancelled = false;
    loadProfileBadge(getSupabase(), userId)
      .then((value) => {
        if (!cancelled) setBadge(value);
      })
      // Without it the item still works: it shows the generic person icon.
      .catch((error: unknown) => console.error('No se pudo leer tu perfil', error));
    return () => {
      cancelled = true;
    };
  }, [userId, onProfile]);

  return badge;
}
