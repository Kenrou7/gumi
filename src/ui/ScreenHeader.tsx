import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Optional trailing action, usually a small Button. */
  action?: ReactNode;
};

export function ScreenHeader({ title, subtitle, action }: ScreenHeaderProps) {
  return (
    <View className="flex-row flex-wrap items-end justify-between gap-3 self-stretch pb-2">
      <View className="shrink gap-1">
        <Text accessibilityRole="header" className="font-display text-headline text-ink">
          {title}
        </Text>
        {subtitle ? <Text className="font-body text-body text-inkSoft">{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}
