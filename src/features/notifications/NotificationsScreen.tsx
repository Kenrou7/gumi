import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';
import { bellClearance } from '@/ui/bellClearance';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import {
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from './notificationsApi';
import { iconFor, notificationHref, notificationText, timeAgo } from './notificationsLogic';
import { useNotificationsList, useRefreshNotifications } from './useNotifications';

type ItemProps = {
  notice: AppNotification;
  now: Date;
  onOpen: (notice: AppNotification) => void;
  onMarkRead: (notice: AppNotification) => void;
};

/**
 * One notice: icon + text + when. Unread ones carry a "Nuevo" tag and bold text, not only color,
 * and a check to mark them read without opening. The check is a sibling of the opening button
 * (a button inside a button is not valid for assistive tech).
 */
function NotificationItem({ notice, now, onOpen, onMarkRead }: ItemProps) {
  const colors = useColors();
  const unread = notice.readAt === null;
  const text = notificationText(notice);
  const when = timeAgo(notice.createdAt, now);
  return (
    <View
      className={`min-h-touch flex-row items-center self-stretch rounded-card border-2 ${
        unread ? 'border-raspberry bg-raspberrySoft' : 'border-hairline bg-surface'
      }`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${unread ? 'Sin leer. ' : ''}${text} ${when}`}
        onPress={() => onOpen(notice)}
        className="min-h-touch flex-1 flex-row items-start gap-3 p-4"
      >
        <Ionicons
          name={iconFor(notice.kind)}
          size={24}
          color={unread ? colors.raspberryPressed : colors.inkSoft}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View className="flex-1 gap-1">
          <Text className={`text-body text-ink ${unread ? 'font-bodyBold' : 'font-body'}`}>
            {text}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {unread ? (
              <Text className="font-bodyBold text-caption text-raspberryPressed">Nuevo</Text>
            ) : null}
            <Text className="font-body text-caption text-inkSoft">
              {notice.businessName} · {when}
            </Text>
          </View>
        </View>
      </Pressable>
      {unread ? (
        <IconButton icon="checkmark" label="Marcar como leído" onPress={() => onMarkRead(notice)} />
      ) : null}
    </View>
  );
}

/** The bell's list: newest first; tapping a notice marks it read and opens its screen. */
export function NotificationsScreen() {
  const router = useRouter();
  const { access } = useAuth();
  const showToast = useToast();
  const query = useNotificationsList();
  const refresh = useRefreshNotifications();
  const notices = query.data ?? [];
  const hasUnread = notices.some((notice) => notice.readAt === null);

  async function open(notice: AppNotification) {
    try {
      if (notice.readAt === null) await markNotificationRead(getSupabase(), notice.id);
      await refresh();
    } catch {
      // Opening the screen matters more than the mark; the next refresh shows it still unread.
      showToast('No pudimos marcar el aviso como leído.', 'error');
    }
    const href = notificationHref(notice.kind, access);
    if (href) router.navigate(href);
  }

  async function markRead(notice: AppNotification) {
    try {
      await markNotificationRead(getSupabase(), notice.id);
      await refresh();
    } catch {
      showToast('No pudimos marcar el aviso como leído.', 'error');
    }
  }

  async function readAll() {
    try {
      await markAllNotificationsRead(getSupabase());
      await refresh();
    } catch {
      showToast('No pudimos marcar los avisos como leídos.', 'error');
    }
  }

  return (
    <Screen>
      <ScreenHeader
        title="Avisos"
        action={
          hasUnread ? (
            // The floating bell covers the top right on phones: keep the action clear of it.
            <View style={bellClearance}>
              <IconButton icon="checkmark-done" label="Marcar todo como leído" onPress={readAll} />
            </View>
          ) : undefined
        }
      />
      {query.isError && !query.data ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar los avisos.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void query.refetch()} />
        </Card>
      ) : null}
      {query.data && notices.length === 0 ? (
        <EmptyState
          title="No tenés avisos"
          body="Acá te contamos si te confirman una reserva, cambia un horario o alguien pide lugar."
          flavor="mintSoft"
        />
      ) : null}
      {notices.map((notice) => (
        <NotificationItem
          key={notice.id}
          notice={notice}
          now={new Date()}
          onOpen={open}
          onMarkRead={markRead}
        />
      ))}
    </Screen>
  );
}
