import { Text, View } from 'react-native';
import { HOUR_GUIDE_WIDTH, type CalendarHeaderProps } from 'react-native-big-calendar';

import { isSameDay, type CalendarEvent } from './calendarLogic';
import type { NowMarker } from './nowLogic';
import { useNowWall } from './useNowWall';

const DAY_BADGE = 36;

type Props = CalendarHeaderProps<CalendarEvent | NowMarker>;

/**
 * The days over the grid. Replaces the widget's header because that one decides "today" with the
 * device's zone and gives every day the same accessible name: here today comes from Buenos Aires
 * and reads "Hoy" (visible and spoken), not only the filled circle.
 */
export function CalendarDayHeader({ dateRange, cellHeight }: Props) {
  const nowWall = useNowWall();
  return (
    <View className="flex-row border-b border-hairline">
      <View style={{ width: HOUR_GUIDE_WIDTH }} />
      {dateRange.map((day) => {
        const isToday = isSameDay(day.toDate(), nowWall);
        return (
          <View
            key={day.toString()}
            className="flex-1 items-center justify-center gap-1 py-1"
            style={{ minHeight: cellHeight }}
          >
            <Text
              testID={isToday ? 'calendar-today' : undefined}
              className={`text-caption ${
                isToday ? 'font-bodyBold text-raspberry' : 'font-body text-inkSoft'
              }`}
            >
              {isToday ? 'Hoy' : day.format('ddd')}
            </Text>
            <View
              className={`items-center justify-center rounded-pill ${isToday ? 'bg-raspberry' : ''}`}
              style={{ minWidth: DAY_BADGE, minHeight: DAY_BADGE }}
            >
              <Text className={`font-bodyBold text-lead ${isToday ? 'text-white' : 'text-ink'}`}>
                {day.format('D')}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
