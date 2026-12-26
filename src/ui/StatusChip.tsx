import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { STATUS_APPEARANCE, statusColors, type BookingStatus } from './status';

/** `label` overrides the default wording (e.g. "Quedan 2 lugares" in the lemon tone). */
export function StatusChip({ status, label: custom }: { status: BookingStatus; label?: string }) {
  const label = custom ?? STATUS_APPEARANCE[status].label;
  const { text, background } = statusColors(status, useColors());

  return (
    <View
      accessibilityLabel={`Estado: ${label}`}
      className="flex-row items-center gap-2 self-start rounded-pill px-3 py-1"
      style={{ backgroundColor: background }}
    >
      <View className="h-2 w-2 rounded-pill" style={{ backgroundColor: text }} />
      <Text className="font-bodyBold text-caption" style={{ color: text }}>
        {label}
      </Text>
    </View>
  );
}
