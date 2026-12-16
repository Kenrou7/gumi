import { useEffect, useState } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness, type Business } from '@/features/business/businessApi';
import { usePrefsVersion } from '@/lib/prefsChanged';
import { getSupabase } from '@/lib/supabase/client';

import { isBlockedByBusiness } from './accountLogic';

/**
 * True while a teacher still has an active business (so deactivating or deleting the account has
 * to wait for pausing it). Stays true while loading or if the read fails: the server enforces it too.
 */
export function useTeacherBlocked(isTeacher: boolean): boolean {
  const userId = useUserId();
  const [business, setBusiness] = useState<Business | null>(null);
  const version = usePrefsVersion();

  useEffect(() => {
    if (!isTeacher || !userId) return;
    let cancelled = false;
    loadMyBusiness(getSupabase(), userId)
      .then((loaded) => {
        if (!cancelled) setBusiness(loaded);
      })
      .catch((error: unknown) => console.error('No se pudo leer el comercio', error));
    return () => {
      cancelled = true;
    };
    // Perfil stays mounted while the teacher pauses the business in another tab: reload on change.
  }, [isTeacher, userId, version]);

  return isBlockedByBusiness(isTeacher, business);
}
