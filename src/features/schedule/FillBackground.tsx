import { View } from 'react-native';

import { occupiedPercent } from './calendarLogic';

/**
 * The class block as its own bar: the booked part (red) fills from the left over the free part
 * (green, the block's own background). An ink divider marks the boundary so it doesn't rely on
 * hue. Decorative: the text and the screen-reader label already say "N/M".
 */
export function FillBackground({ booked, capacity }: { booked: number; capacity: number }) {
  const percent = occupiedPercent({ booked, capacity });
  if (percent <= 0) return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${percent}%` }}
      className={`bg-fillBooked ${percent < 100 ? 'border-r-2 border-ink' : ''}`}
    />
  );
}
