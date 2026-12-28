import Ionicons from '@expo/vector-icons/Ionicons';
import { lazy, Suspense } from 'react';
import { Pressable, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { sizes } from '@/design/tokens';

import { loadCancelBookingIcon } from './loadCancelBookingIcon';

// Ionicons has no calendar with a cross, so "cancel a booking" comes from Material Community.
const CANCEL_ICON = 'calendar-remove';
const CancelBookingIcon = lazy(loadCancelBookingIcon);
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
        <Suspense fallback={<View style={{ width: 24, height: 24 }} />}>
          <CancelBookingIcon color={colors.raspberry} />
        </Suspense>
      ) : (
        <Ionicons name={icon} size={22} color={colors.raspberry} />
      )}
    </Pressable>
  );
}
