import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { LIVE_REFETCH_INTERVAL_MS } from '@/lib/query/config';
import { queryKeys } from '@/lib/query/keys';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';

import { loadNotifications, loadUnreadCount } from './notificationsApi';

/**
 * Unread count for the bell. The bell is always in view, so it re-reads every few seconds and
 * when the app comes back to the front. 0 while unknown: the bell is a hint, the list shows errors.
 */
export function useUnreadCount(): number {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: queryKeys.unreadCount(userId ?? ''),
    enabled: userId !== null,
    refetchInterval: LIVE_REFETCH_INTERVAL_MS,
    queryFn: () => loadUnreadCount(getSupabase()),
  });
  return data ?? 0;
}

/** The notices list, fresh while the Avisos screen is in view. */
export function useNotificationsList() {
  const userId = useUserId();
  return useLiveQuery({
    queryKey: queryKeys.notifications(userId ?? ''),
    enabled: userId !== null,
    queryFn: () => loadNotifications(getSupabase()),
  });
}

/** After reading a notice (or all): both the list and the bell's count re-read at once. */
export function useRefreshNotifications(): () => Promise<void> {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useCallback(async () => {
    if (!userId) return;
    // The unread key sits under the notifications prefix: one invalidation covers both.
    await queryClient.invalidateQueries({ queryKey: queryKeys.notifications(userId) });
  }, [queryClient, userId]);
}
