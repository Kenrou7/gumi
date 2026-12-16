import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMotion } from '@/design/MotionProvider';
import { useTheme } from '@/design/ThemeProvider';
import { spacing } from '@/design/tokens';
import { IconButton } from '@/ui/IconButton';

import { NavButton } from './NavButton';
import {
  BUSINESS_GROUP,
  pendingBadgeText,
  pendingLabel,
  type NavItem,
  type PendingByRoute,
} from './navModel';

const BACKDROP = 'rgba(36, 26, 77, 0.45)'; // `ink` at 45%, like the other modals

type Props = {
  items: NavItem[];
  selected: string;
  pendingByRoute: PendingByRoute;
  onSelect: (route: string) => void;
  /** Backdrop tap, the close button, Android back or Escape. */
  onClose: () => void;
};

/** Phones: the screens of "Mi comercio" in a sheet over the bar. Always has a way out. */
export function BusinessSheet({ items, selected, pendingByRoute, onSelect, onClose }: Props) {
  const { style: themeStyle } = useTheme();
  const { reduced } = useMotion();
  const { bottom } = useSafeAreaInsets();
  return (
    // A Modal renders outside the root view, so it brings the color variables itself.
    <Modal transparent animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={[themeStyle, { backgroundColor: BACKDROP }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          onPress={onClose}
          className="flex-1"
        />
        <View
          accessibilityRole="tablist"
          accessibilityLabel={BUSINESS_GROUP.title}
          className="gap-1 rounded-t-card border-t-2 border-hairline bg-surface px-4 pt-3"
          style={{ paddingBottom: bottom + spacing[4] }}
        >
          <View className="flex-row items-center justify-between pl-2">
            <Text accessibilityRole="header" className="font-heading text-lead text-ink">
              {BUSINESS_GROUP.title}
            </Text>
            <IconButton icon="close" label="Cerrar Mi comercio" onPress={onClose} />
          </View>
          {items.map((item) => (
            <NavButton
              key={item.route}
              layout="row"
              title={item.title}
              label={pendingLabel(item.title, pendingByRoute[item.route] ?? 0)}
              icon={item.icon}
              badge={pendingBadgeText(pendingByRoute[item.route] ?? 0)}
              selected={selected === item.route}
              onPress={() => onSelect(item.route)}
            />
          ))}
        </View>
      </View>
    </Modal>
  );
}
