import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type ConsentCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  accessibilityLabel: string;
  /** What the person reads next to the box (it may carry links). */
  children: ReactNode;
  error?: string;
};

/** The mandatory-consent checkbox: same look for the legal texts and the health-data pledge. */
export function ConsentCheckbox({
  checked,
  onChange,
  accessibilityLabel,
  children,
  error,
}: ConsentCheckboxProps) {
  const colors = useColors();
  const box = checked ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface';

  return (
    <View className="gap-1 self-stretch">
      <View className="flex-row items-start gap-3">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ checked }}
          onPress={() => onChange(!checked)}
          hitSlop={10}
          className={`h-7 w-7 items-center justify-center rounded-check border-2 ${
            error && !checked ? 'border-danger bg-surface' : box
          }`}
        >
          {checked ? <Ionicons name="checkmark" size={20} color={colors.white} /> : null}
        </Pressable>
        <Text className="shrink font-body text-body text-ink">{children}</Text>
      </View>
      {error && !checked ? (
        <Text accessibilityRole="alert" className="pl-10 font-body text-small text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
