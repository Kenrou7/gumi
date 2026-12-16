import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { spacing } from '@/design/tokens';
import { bellLabel } from '@/features/notifications/notificationsLogic';
import { useUnreadCount } from '@/features/notifications/useNotifications';

import { pendingBadgeText } from './navModel';

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** Bell at the top of every screen with the bar: opens Avisos; the bubble counts the unread. */
export function NotificationBell() {
  const colors = useColors();
  const router = useRouter();
  const unread = useUnreadCount();
  const badge = pendingBadgeText(unread);
  const label = bellLabel(unread);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.navigate('/avisos')}
      hitSlop={4}
      className="min-h-touch min-w-touch items-center justify-center rounded-full"
      {...hoverTitle(label)}
    >
      <View aria-hidden>
        <Ionicons
          name={unread > 0 ? 'notifications' : 'notifications-outline'}
          size={24}
          color={unread > 0 ? colors.raspberry : colors.inkSoft}
        />
        {badge ? (
          <View
            className="absolute -right-3 -top-2 items-center rounded-pill border-2 border-canvas bg-raspberry px-1"
            style={{ minWidth: spacing[5] }}
          >
            <Text className="font-bodyBold text-caption text-white" maxFontSizeMultiplier={1.2}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
