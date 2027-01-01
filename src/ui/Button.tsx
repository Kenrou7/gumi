import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  /** Stretch to the container width (forms, bottom actions). */
  block?: boolean;
  /** Ionicons glyph shown before the label. */
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityHint?: string;
  /** Overrides the spoken name when several buttons share the same visible label. */
  accessibilityLabel?: string;
};

const CONTAINER: Record<ButtonVariant, string> = {
  primary: 'bg-raspberry',
  secondary: 'bg-raspberrySoft',
  ghost: 'bg-transparent',
};

const PRESSED: Record<ButtonVariant, string> = {
  primary: 'bg-raspberryPressed',
  secondary: 'bg-raspberrySoft',
  ghost: 'bg-raspberrySoft',
};

const LABEL: Record<ButtonVariant, string> = {
  primary: 'text-white',
  secondary: 'text-raspberry',
  ghost: 'text-raspberry',
};

/** Gumi's signature interaction: the button squishes like a gummy when pressed. */
const SQUISH = [{ scaleX: 1.03 }, { scaleY: 0.94 }];

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  block = false,
  icon,
  accessibilityHint,
  accessibilityLabel,
}: ButtonProps) {
  const colors = useColors();
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => (pressed ? { transform: SQUISH } : undefined)}
      className={block ? 'self-stretch' : 'self-start'}
    >
      {({ pressed }) => (
        <View
          className={`min-h-touch flex-row items-center justify-center gap-2 rounded-button px-6 py-3 ${
            pressed ? PRESSED[variant] : CONTAINER[variant]
          } ${inactive ? 'opacity-50' : ''}`}
        >
          {loading ? (
            <ActivityIndicator
              size="small"
              color={variant === 'primary' ? colors.white : colors.raspberry}
            />
          ) : null}
          {icon && !loading ? (
            <Ionicons
              name={icon}
              size={20}
              color={variant === 'primary' ? colors.white : colors.raspberry}
            />
          ) : null}
          <Text className={`font-bodyBold text-body ${LABEL[variant]}`}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
