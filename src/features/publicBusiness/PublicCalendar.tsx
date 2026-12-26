import { useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { useWeekStart } from '@/features/calendar/calendarPrefs';
import { AgendaCalendar } from '@/features/schedule/AgendaCalendar';
import { CalendarNav } from '@/features/schedule/CalendarNav';
import { modeForWidth, shiftDate, toWallClock } from '@/features/schedule/calendarLogic';
import { PanelModal } from '@/features/schedule/PanelModal';
import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';

import { SessionCard } from './SessionCard';
import { toCalendarSession, type PublicSession } from './weekView';

type Props = {
  sessions: PublicSession[];
  now: Date;
  busyId: string | null;
  selectedIds: Set<string>;
  preview: boolean;
  /** What the shop calls its classes ("clases", "turnos"…). */
  word: Word;
  /** Names the shop on the sessions I booked, which the grid draws as mine. */
  business: { name: string; slug: string };
  onBook: (session: PublicSession) => void;
};

function today(): Date {
  const wall = toWallClock(new Date());
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate());
}

/** The shop's classes on the day/week grid; tapping one opens the same card the list shows. */
export function PublicCalendar({
  sessions,
  now,
  busyId,
  selectedIds,
  preview,
  word,
  business,
  onBook,
}: Props) {
  const { width } = useWindowDimensions();
  const mode = modeForWidth(width);
  const [weekStart] = useWeekStart();
  const [date, setDate] = useState(today);
  const [openId, setOpenId] = useState<string | null>(null);
  const { name: businessName, slug: businessSlug } = business;
  const calendarSessions = useMemo(
    () => sessions.map((s) => toCalendarSession(s, { name: businessName, slug: businessSlug })),
    [sessions, businessName, businessSlug],
  );
  // Looked up by id so the card reflects the refreshed list after booking.
  const open = sessions.find((s) => s.id === openId);

  return (
    <View className="gap-3">
      <CalendarNav
        date={date}
        mode={mode}
        weekStart={weekStart}
        onPrevious={() => setDate(shiftDate(date, mode, -1))}
        onNext={() => setDate(shiftDate(date, mode, 1))}
        onToday={() => setDate(today())}
      />
      <AgendaCalendar
        sessions={calendarSessions}
        date={date}
        mode={mode}
        weekStart={weekStart}
        onPressSession={(session) => setOpenId(session.id)}
      />
      {open ? (
        <PanelModal onClose={() => setOpenId(null)}>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            {open.title}
          </Text>
          <SessionCard
            session={open}
            now={now}
            busy={busyId === open.id}
            selected={selectedIds.has(open.id)}
            preview={preview}
            word={word}
            onBook={() => {
              onBook(open);
              setOpenId(null);
            }}
          />
          <Button label="Cerrar" variant="ghost" onPress={() => setOpenId(null)} />
        </PanelModal>
      ) : null}
    </View>
  );
}
