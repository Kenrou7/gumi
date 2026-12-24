import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type DangerZoneProps = {
  /** One short line on why these actions deserve a second look. */
  description: string;
  children: ReactNode;
};

/**
 * Groups the serious actions (deactivate, delete…). The danger border is not the only cue:
 * the warning icon and the "Zona de peligro" title say it too.
 */
export function DangerZone({ description, children }: DangerZoneProps) {
  const colors = useColors();
  return (
    <View className="gap-3 rounded-input border-2 border-danger bg-surface p-4">
      <View className="flex-row items-center gap-2">
        <Ionicons name="warning-outline" size={22} color={colors.danger} accessible={false} />
        <Text accessibilityRole="header" className="shrink font-bodyBold text-body text-danger">
          Zona de peligro
        </Text>
      </View>
      <Text className="font-body text-caption text-inkSoft">{description}</Text>
      {children}
    </View>
  );
}
