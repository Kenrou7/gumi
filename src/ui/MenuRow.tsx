import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type MenuRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** Accessible name when it must say more than the visible text (e.g. which pack). */
  accessibilityLabel?: string;
  onPress: () => void;
};

/** One option of a "⋮" menu sheet: icon and text, 44 px tall. */
export function MenuRow({ icon, label, accessibilityLabel = label, onPress }: MenuRowProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-3 rounded-card px-2"
    >
      <Ionicons name={icon} size={22} color={colors.raspberry} accessible={false} />
      <Text className="shrink font-bodyBold text-body text-ink">{label}</Text>
    </Pressable>
  );
}
