import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { groupByDay } from '@/features/classView/dayGroups';
import { NEUTRAL_BOOKING, type Word } from '@/features/vocabulary/vocabulary';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';

import {
  eventAccessibilityLabel,
  formatClock,
  occupancyLabel,
  toCalendarEvent,
  type CalendarSession,
} from './calendarLogic';
import { FillBar } from './FillBar';

type Props = {
  sessions: CalendarSession[];
  now: Date;
  /** Empty-state text; the default speaks to the teacher. */
  empty?: { title: string; body: string };
  onPressSession: (session: CalendarSession) => void;
};

/** The teacher's empty week, in the shop's own word. */
export function emptyWeek(word: Word): { title: string; body: string } {
  return {
    title: `No hay ${word.plural} en esta semana`,
    body: 'Probá con otra semana o sumá un horario.',
  };
}

const DEFAULT_EMPTY = emptyWeek(NEUTRAL_BOOKING);

/** The classes of the week as a list by day: same data and same detail panel as the calendar. */
export function SessionList({ sessions, now, empty = DEFAULT_EMPTY, onPressSession }: Props) {
  const days = groupByDay(sessions, now);
  if (days.length === 0) {
    return <EmptyState title={empty.title} body={empty.body} />;
  }
  return (
    <View className="gap-3">
      {days.map((day) => (
        <Card key={day.key}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            {day.heading}
          </Text>
          {day.sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              onPress={() => onPressSession(session)}
            />
          ))}
        </Card>
      ))}
    </View>
  );
}

function SessionRow({ session, onPress }: { session: CalendarSession; onPress: () => void }) {
  const colors = useColors();
  const event = toCalendarEvent(session);
  const taken = session.taken !== undefined;
  const cancelled = session.status === 'cancelled';
  const full = !taken && !cancelled && session.booked >= session.capacity;
  const time = formatClock(event.start);
  return (
    <View
      className={`gap-1 border-b border-hairline pb-3 ${
        taken ? 'rounded-input border-l-4 border-l-raspberry bg-raspberrySoft px-3 pt-3' : ''
      }`}
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text
            className={`font-bodyStrong text-body ${cancelled ? 'text-inkSoft line-through' : 'text-ink'}`}
          >
            {time} · {session.title}
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            {session.taken ? (
              <Ionicons
                name="ticket"
                size={14}
                color={colors.raspberry}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            ) : null}
            {session.taken ? ' ' : ''}
            {occupancyLabel(session)}
            {session.taken ? ` · ${session.taken.businessName}` : ''}
            {full ? ' · Completa' : ''}
            {session.rescheduled && !cancelled ? ' · ↻ Cambió de horario' : ''}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ver detalle: ${eventAccessibilityLabel(event)}`}
          onPress={onPress}
          className="min-h-touch justify-center rounded-pill bg-raspberrySoft px-4"
        >
          <Text className="font-bodyBold text-body text-raspberry">Ver detalle</Text>
        </Pressable>
      </View>
      {cancelled || taken ? null : <FillBar booked={session.booked} capacity={session.capacity} />}
    </View>
  );
}
