import { useContext } from 'react';
import { Text, View } from 'react-native';
import { HOUR_GUIDE_WIDTH, type CalendarHeaderProps } from 'react-native-big-calendar';

import { ClosedPeriodsContext } from './closedDaysContext';
import { closedPeriodOn } from './closedDaysLogic';
import { isSameDay, type CalendarEvent } from './calendarLogic';
import { isPastDay, type NowMarker } from './nowLogic';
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
  const closedPeriods = useContext(ClosedPeriodsContext);
  return (
    <View className="flex-row border-b border-hairline">
      <View style={{ width: HOUR_GUIDE_WIDTH }} />
      {dateRange.map((day) => {
        const isToday = isSameDay(day.toDate(), nowWall);
        const past = isPastDay(day.toDate(), nowWall);
        const closed = closedPeriodOn(closedPeriods, day.format('YYYY-MM-DD'));
        return (
          <View
            key={day.toString()}
            className={`flex-1 items-center justify-center gap-1 py-1 ${closed || past ? 'bg-sunken' : ''}`}
            accessibilityLabel={past ? `${day.format('dddd D')}, ya pasó` : undefined}
            style={{ minHeight: cellHeight }}
          >
            <Text
              testID={isToday ? 'calendar-today' : undefined}
              className={`text-caption ${
                isToday ? 'font-bodyBold text-raspberry' : 'font-body text-inkSoft'
              }`}
            >
              {isToday ? 'Hoy' : past ? `${day.format('ddd')} · pasó` : day.format('ddd')}
            </Text>
            <View
              className={`items-center justify-center rounded-pill ${isToday ? 'bg-raspberry' : ''}`}
              style={{ minWidth: DAY_BADGE, minHeight: DAY_BADGE }}
            >
              <Text
                className={`font-bodyBold text-lead ${isToday ? 'text-white' : past ? 'text-inkSoft' : 'text-ink'}`}
              >
                {day.format('D')}
              </Text>
            </View>
            {closed ? (
              // Text, not only a colour: "Cerrado" plus the reason when there is one.
              <Text
                accessibilityLabel={`Cerrado${closed.reason ? `: ${closed.reason}` : ''}`}
                numberOfLines={2}
                className="px-1 text-center font-bodyBold text-caption text-danger"
              >
                {closed.reason ? `Cerrado · ${closed.reason}` : 'Cerrado'}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
