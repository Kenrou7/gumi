import { Text, View } from 'react-native';

import { typeScale } from '@/design/tokens';

import { formatClock } from './calendarLogic';

const DOT = 10;
const LINE = 2;
/** Centres the time pill on the line (half the caption's line height). */
const PILL_OFFSET = typeScale.caption[1] / 2;

type Props = {
  /** Position from the calendar widget (top of the minute in today's column). */
  style: unknown;
  nowWall: Date;
};

/**
 * Current-time line across today's column: a dot where it starts, the line, and the time in a
 * pill at the end, so it never depends on colour alone. Decorative for screen readers (the day
 * header already says "Hoy") and transparent to taps, so the cells and classes under it still work.
 */
export function NowLine({ style, nowWall }: Props) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      testID="now-line"
      style={[
        style as object,
        // The widget insets and colours events; the line spans the whole column, over the classes.
        {
          left: 0,
          right: 0,
          start: 0,
          end: 0,
          marginLeft: 0,
          marginRight: 0,
          height: 0,
          minHeight: 0,
          minWidth: 0,
          padding: 0,
          borderRadius: 0,
          shadowOpacity: 0,
          elevation: 0,
          overflow: 'visible',
          backgroundColor: 'transparent',
          zIndex: 1000,
        },
      ]}
    >
      <View className="bg-raspberry" style={{ height: LINE, marginTop: -LINE / 2 }} />
      <View
        className="absolute rounded-pill bg-raspberry"
        style={{ left: 0, top: -DOT / 2, width: DOT, height: DOT }}
      />
      <View
        className="absolute rounded-pill bg-raspberry px-2"
        style={{ right: 2, top: -PILL_OFFSET }}
      >
        <Text className="font-bodyBold text-caption text-white">{formatClock(nowWall)}</Text>
      </View>
    </View>
  );
}
