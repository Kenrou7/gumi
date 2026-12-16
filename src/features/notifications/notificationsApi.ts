import type { Database } from '@/lib/supabase/database.types';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

export type NotificationKind = Database['public']['Enums']['notification_kind'];

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  businessName: string;
  sessionTitle: string | null;
  sessionStartsAt: string | null;
  /** Student's name: only on the notices a class's teacher gets. */
  actorName: string | null;
  /** The student took it back right after booking (student_cancelled). */
  undone: boolean;
  readAt: string | null;
  createdAt: string;
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadNotifications(client: TypedSupabaseClient): Promise<AppNotification[]> {
  const { data, error } = await client.rpc('get_my_notifications', { p_limit: 50 });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    kind: row.kind,
    businessName: row.business_name,
    sessionTitle: row.session_title,
    sessionStartsAt: row.session_starts_at,
    actorName: row.actor_name,
    undone: (row.data as { undone?: boolean } | null)?.undone === true,
    readAt: row.read_at,
    createdAt: row.created_at,
  }));
}

export async function loadUnreadCount(client: TypedSupabaseClient): Promise<number> {
  const { data, error } = await client.rpc('get_unread_notification_count');
  throwIfError(error);
  return data ?? 0;
}

export async function markNotificationRead(
  client: TypedSupabaseClient,
  notificationId: string,
): Promise<void> {
  const { error } = await client.rpc('mark_notification_read', {
    p_notification_id: notificationId,
  });
  throwIfError(error);
}

export async function markAllNotificationsRead(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.rpc('mark_all_notifications_read');
  throwIfError(error);
}
