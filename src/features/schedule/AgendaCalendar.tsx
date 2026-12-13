import 'dayjs/locale/es';

import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Calendar } from 'react-native-big-calendar';

import { colors, fonts, typeScale } from '@/design/tokens';

import {
  eventAccessibilityLabel,
  formatClock,
  hourBounds,
  occupancyLabel,
  occupiedPercent,
  toCalendarEvent,
  type CalendarEvent,
  type CalendarMode,
  type CalendarSession,
} from './calendarLogic';

const HOUR_ROW_HEIGHT = 64;
const CALENDAR_HEIGHT = 560;
/** Phones show a day, so there is room for a bigger font in each block. */
const MIN_TOUCH = 44;

type Props = {
  sessions: CalendarSession[];
  /** Wall-clock date (Buenos Aires fields) of the day/week on screen. */
  date: Date;
  mode: CalendarMode;
  onPressSession: (session: CalendarSession) => void;
  /** Wall-clock date of the tapped empty hour. */
  onPressEmptyCell: (wall: Date) => void;
};

const THEME = {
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
};

/** Week (or day) grid with the concrete classes; occupancy and state are always text. */
export function AgendaCalendar({ sessions, date, mode, onPressSession, onPressEmptyCell }: Props) {
  const events = useMemo(() => sessions.map(toCalendarEvent), [sessions]);
  const { minHour, maxHour } = useMemo(() => hourBounds(events), [events]);

  return (
    <View className="overflow-hidden self-stretch rounded-card border border-hairline bg-surface">
      <Calendar<CalendarEvent>
        events={events}
        date={date}
        mode={mode}
        height={CALENDAR_HEIGHT}
        hourRowHeight={HOUR_ROW_HEIGHT}
        minHour={minHour}
        maxHour={maxHour}
        scrollOffsetMinutes={Math.max(0, 8 - minHour) * 60}
        locale="es"
        ampm={false}
        weekStartsOn={1}
        swipeEnabled={false}
        hideNowIndicator
        theme={THEME}
        onPressCell={onPressEmptyCell}
        renderEvent={(event, touchable) => (
          <EventBlock
            key={touchable.key}
            event={event}
            style={touchable.style}
            onPress={() => onPressSession(event.session)}
          />
        )}
      />
    </View>
  );
}

/** Text stays `ink` on `surface`; the occupancy is shown by the fill bar, not the block colour. */
const ACTIVE_BLOCK = 'border-outline bg-surface';
const CANCELLED_BLOCK = 'border-outline bg-sunken';

type EventBlockProps = {
  event: CalendarEvent;
  style: unknown;
  onPress: () => void;
};

function EventBlock({ event, style, onPress }: EventBlockProps) {
  const { session } = event;
  const cancelled = session.status === 'cancelled';
  const full = !cancelled && session.booked >= session.capacity;
  const colorClass = cancelled ? 'text-inkSoft' : 'text-ink';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={eventAccessibilityLabel(event)}
      accessibilityHint="Abre el detalle de la clase"
      onPress={onPress}
      // The library positions the block; we only add a minimum touch height.
      style={[style as object, { minHeight: MIN_TOUCH }]}
    >
      <View
        className={`flex-1 overflow-hidden rounded-input border-2 px-1 py-1 ${
          cancelled ? CANCELLED_BLOCK : ACTIVE_BLOCK
        }`}
        style={cancelled ? { opacity: 0.8 } : undefined}
      >
        {/* One Text with line breaks (not sibling blocks): the browser then reads the block as
            "Yoga 10:00 · 0/10", which the label starts with ("label in name", WCAG 2.5.3). The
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
                name="person"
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
        {cancelled ? null : <FillBar percent={occupiedPercent(session)} />}
      </View>
    </Pressable>
  );
}

/** Stripes on the occupied part so it differs from the free part by texture, not only hue. */
const OCCUPIED_STRIPES = {
  backgroundImage: `repeating-linear-gradient(45deg, ${colors.danger} 0 4px, ${colors.ink} 4px 6px)`,
} as object;

/**
 * Proportional fill: occupied (dark red, striped on web) from the left, free (light green) for
 * the rest. Decorative: the text and the screen-reader label already say "N/M".
 */
function FillBar({ percent }: { percent: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="mt-1 h-2 flex-row overflow-hidden rounded-input border border-ink bg-mintSoft"
    >
      <View style={[{ width: `${percent}%` }, OCCUPIED_STRIPES]} className="h-full bg-danger" />
    </View>
  );
}
