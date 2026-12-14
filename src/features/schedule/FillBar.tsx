import { View } from 'react-native';

import { colorVar } from '@/design/colorVars';

import { occupiedPercent } from './calendarLogic';

/** Stripes on the occupied part so it differs from the free part by texture, not only hue. */
const OCCUPIED_STRIPES = {
  backgroundImage: `repeating-linear-gradient(45deg, ${colorVar('danger')} 0 4px, ${colorVar('ink')} 4px 6px)`,
} as object;

/**
 * Proportional fill: occupied (dark red, striped on web) from the left, free (light green) for
 * the rest. Decorative: the text and the screen-reader label already say "N/M".
 */
export function FillBar({ booked, capacity }: { booked: number; capacity: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="mt-1 h-2 flex-row overflow-hidden rounded-input border border-ink bg-mintSoft"
    >
      <View
        style={[{ width: `${occupiedPercent({ booked, capacity })}%` }, OCCUPIED_STRIPES]}
        className="h-full bg-danger"
      />
    </View>
  );
}
