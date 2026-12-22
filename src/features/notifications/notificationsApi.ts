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
  /** Credits added by hand (credits_granted). */
  quantity: number | null;
  /** The teacher's reason for adding credits, when there was one. */
  note: string | null;
  /** When the expiring pack stops being valid (credits_expiring). */
  expiresAt: string | null;
  readAt: string | null;
  createdAt: string;
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

type NoticeData = {
  undone?: boolean;
  quantity?: number;
  note?: string | null;
  expires_at?: string;
};

function extraFields(
  raw: unknown,
): Pick<AppNotification, 'undone' | 'quantity' | 'note' | 'expiresAt'> {
  const data = (raw ?? {}) as NoticeData;
  return {
    undone: data.undone === true,
    quantity: data.quantity ?? null,
    note: data.note ?? null,
    expiresAt: data.expires_at ?? null,
  };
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
    ...extraFields(row.data),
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
