import 'dayjs/locale/es';

import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useContext, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Calendar } from 'react-native-big-calendar';

import { useColors } from '@/design/ThemeProvider';
import type { WeekStart } from '@/features/calendar/calendarPrefs';
import { fonts, typeScale, type Palette } from '@/design/tokens';

import {
  eventAccessibilityLabel,
  formatClock,
  hourBounds,
  occupancyLabel,
  toCalendarEvent,
  type CalendarEvent,
  type CalendarMode,
  type CalendarSession,
  toWallClock,
} from './calendarLogic';
import { CalendarDayHeader } from './CalendarDayHeader';
import { ClosedPeriodsContext } from './closedDaysContext';
import { closedPeriodOn, wallDayIso } from './closedDaysLogic';
import { FillBackground } from './FillBackground';
import { NowLine } from './NowLine';
import {
  initialScrollMinutes,
  isNowMarker,
  isPastCell,
  showsNowLine,
  visibleDays,
  withNowMarker,
  type NowMarker,
} from './nowLogic';
import { useNowWall } from './useNowWall';

const HOUR_ROW_HEIGHT = 64;
const CALENDAR_HEIGHT = 560;
/** Phones show a day, so there is room for a bigger font in each block. */
const MIN_TOUCH = 44;

type Props = {
  sessions: CalendarSession[];
  /** Wall-clock date (Buenos Aires fields) of the day/week on screen. */
  date: Date;
  mode: CalendarMode;
  weekStart: WeekStart;
  onPressSession: (session: CalendarSession) => void;
  /** Wall-clock date of the tapped empty hour. */
  /** Omit it when tapping an empty hour must do nothing (the student's view). */
  onPressEmptyCell?: (wall: Date) => void;
};

const themeFor = (colors: Palette) => ({
  palette: {
    primary: { main: colors.raspberry, contrastText: colors.white },
    nowIndicator: colors.danger,
    gray: {
      100: colors.hairline,
      200: colors.hairline,
      300: colors.hairline,
      500: colors.inkSoft,
      800: colors.ink,
    },
  },
  typography: {
    xs: { fontFamily: fonts.body, fontSize: 12 },
    sm: { fontFamily: fonts.bodyStrong, fontSize: 14 },
    xl: { fontFamily: fonts.bodyBold, fontSize: 18 },
  },
});

/** Week (or day) grid with the concrete classes; occupancy and state are always text. */
export function AgendaCalendar({
  sessions,
  date,
  mode,
  weekStart,
  onPressSession,
  onPressEmptyCell,
}: Props) {
  const colors = useColors();
  const theme = useMemo(() => themeFor(colors), [colors]);
  const events = useMemo(() => sessions.map(toCalendarEvent), [sessions]);
  const { minHour, maxHour } = useMemo(() => hourBounds(events), [events]);
  const nowWall = useNowWall();
  const closedPeriods = useContext(ClosedPeriodsContext);
  // The whole column of a closed day is tinted (the header says why, in text).
  // Hours already over are tinted the same way (the day header says "ya pasó" in text).
  const closedCellStyle = useCallback(
    (cell?: Date) =>
      cell && (closedPeriodOn(closedPeriods, wallDayIso(cell)) || isPastCell(cell, nowWall))
        ? { backgroundColor: colors.sunken }
        : {},
    [closedPeriods, colors.sunken, nowWall],
  );
  const days = useMemo(() => visibleDays(date, mode, weekStart), [date, mode, weekStart]);
  const items = useMemo(
    () => (showsNowLine(nowWall, days, minHour, maxHour) ? withNowMarker(events, nowWall) : events),
    [events, nowWall, days, minHour, maxHour],
  );
  const rangeKey = `${mode}:${days[0]?.getTime() ?? 0}`;
  const startsKey = events.map((event) => event.start.getTime()).join(',');
  // Where the grid opens. "Now" is read only when the days, hours or classes change, never on the
  // minute tick: the widget scrolls again whenever this number changes.
  const scrollOffsetMinutes = useMemo(
    () =>
      initialScrollMinutes({
        nowWall: toWallClock(new Date()),
        days,
        minHour,
        maxHour,
        starts: events.map((event) => event.start),
      }),
    // startsKey stands for events: a refetch with the same classes must not scroll the grid back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, minHour, maxHour, startsKey],
  );

  return (
    <View className="overflow-hidden self-stretch rounded-card border border-hairline bg-surface">
      <Calendar<CalendarEvent | NowMarker>
        // A new day or week opens fresh, at its own starting point.
        key={rangeKey}
        events={items}
        date={date}
        mode={mode}
        height={CALENDAR_HEIGHT}
        hourRowHeight={HOUR_ROW_HEIGHT}
        minHour={minHour}
        maxHour={maxHour}
        scrollOffsetMinutes={scrollOffsetMinutes}
        locale="es"
        ampm={false}
        weekStartsOn={weekStart}
        swipeEnabled={false}
        hideNowIndicator
        theme={theme}
        renderHeader={CalendarDayHeader}
        calendarCellStyle={closedCellStyle}
        onPressCell={onPressEmptyCell}
        renderEvent={(event, touchable) =>
          isNowMarker(event) ? (
            <NowLine key={touchable.key} style={touchable.style} />
          ) : (
            <EventBlock
              key={touchable.key}
              event={event}
              style={touchable.style}
              onPress={() => onPressSession(event.session)}
            />
          )
        }
      />
    </View>
  );
}

/** The block is the bar: its own background is the free part, the booked part is drawn over it. */
const ACTIVE_BLOCK = 'border-outline bg-mintSoft';
const CANCELLED_BLOCK = 'border-outline bg-sunken';
/** A class the account takes: other colour, dashed edge, and always the "Vas"/"Pendiente" text. */
const TAKEN_BLOCK = 'border-dashed border-raspberry bg-raspberrySoft';

type EventBlockProps = {
  event: CalendarEvent;
  style: unknown;
  onPress: () => void;
};

function EventBlock({ event, style, onPress }: EventBlockProps) {
  const colors = useColors();
  const { session } = event;
  const taken = session.taken !== undefined;
  const cancelled = session.status === 'cancelled';
  const full = !taken && !cancelled && session.booked >= session.capacity;
  const colorClass = cancelled ? 'text-inkSoft' : 'text-ink';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={eventAccessibilityLabel(event)}
      accessibilityHint="Abre el detalle"
      onPress={onPress}
      // The library positions the block; we only add a minimum touch height.
      style={[style as object, { minHeight: MIN_TOUCH }]}
    >
      <View
        className={`flex-1 overflow-hidden rounded-input border-2 px-1 py-1 ${
          taken ? TAKEN_BLOCK : cancelled ? CANCELLED_BLOCK : ACTIVE_BLOCK
        }`}
        style={cancelled ? { opacity: 0.8 } : undefined}
      >
        {cancelled || taken ? null : (
          <FillBackground booked={session.booked} capacity={session.capacity} />
        )}
        {/* One Text with line breaks (not sibling blocks): the browser then reads the block as
            "Alfarería 10:00 · 0/10", which the label starts with ("label in name", WCAG 2.5.3). The
            person icon sits after the occupancy, joined by a non-breaking space so it never
            wraps alone; it is decorative: the label spells out "N reservados de M lugares". */}
        <Text numberOfLines={4} className={`font-bodyStrong text-caption ${colorClass}`}>
          <Text className={`font-bodyBold ${cancelled ? 'line-through' : ''}`}>
            {session.title}
          </Text>
          {'\n'}
          {formatClock(event.start)} · {occupancyLabel(session)}
          {cancelled ? null : (
            <>
              {' '}
              <Ionicons
                name={taken ? 'ticket' : 'person'}
                size={typeScale.caption[0]}
                color={colors.ink}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </>
          )}
          {full ? ' · Completa' : ''}
          {session.rescheduled && !cancelled ? '\n↻ Cambió de horario' : ''}
        </Text>
      </View>
    </Pressable>
  );
}
