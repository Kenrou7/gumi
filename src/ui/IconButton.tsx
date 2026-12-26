import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { sizes } from '@/design/tokens';

// Ionicons has no calendar with a cross, so "cancel a booking" comes from Material Community.
const CANCEL_ICON = 'calendar-remove';
type IconName = keyof typeof Ionicons.glyphMap | typeof CANCEL_ICON;

type IconButtonProps = {
  icon: IconName;
  /** Accessible name and web hover description: says what the action does. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** An action shown as an icon (no visible text): 44 px touch area, labelled for screen readers. */
export function IconButton({ icon, label, onPress, disabled = false }: IconButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={{ width: sizes.touch }}
      className={`min-h-touch items-center justify-center rounded-full ${disabled ? 'opacity-50' : ''}`}
      {...hoverTitle(label)}
    >
      {icon === CANCEL_ICON ? (
        <MaterialCommunityIcons name={CANCEL_ICON} size={24} color={colors.raspberry} />
      ) : (
        <Ionicons name={icon} size={22} color={colors.raspberry} />
      )}
    </Pressable>
  );
}
