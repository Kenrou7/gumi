import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { useWeekStart } from '@/features/calendar/calendarPrefs';
import { ClassViewToggle } from '@/features/classView/ClassViewToggle';
import { useViewMode } from '@/features/classView/viewMode';
import { InstallBanner } from '@/features/install/InstallBanner';
import { AgendaCalendar } from '@/features/schedule/AgendaCalendar';
import { CalendarNav } from '@/features/schedule/CalendarNav';
import {
  modeForWidth,
  shiftDate,
  toWallClock,
  visibleRange,
} from '@/features/schedule/calendarLogic';
import { SessionList } from '@/features/schedule/SessionList';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';

import { inRange } from './agendaLogic';
import { ReserveClassButton } from './ReserveClassButton';
import { TakenClassDetail } from './TakenClassDetail';
import { TakenExtras } from './TakenExtras';
import { loadTaken } from './takenApi';

function today(): Date {
  const wall = toWallClock(new Date());
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate());
}

const WEEK_EMPTY = {
  title: 'No tenés reservas en esta semana',
  body: 'Probá con otra semana o hacé una reserva.',
};

/** Student's Agenda: the classes booked (confirmed and pending) in every shop they belong to. */
export function StudentAgendaScreen() {
  const userId = useUserId();
  const { width } = useWindowDimensions();
  const mode = modeForWidth(width);
  const [view, setView] = useViewMode('student', userId);
  const [weekStart] = useWeekStart();
  const navMode = view === 'list' ? 'week' : mode;
  const [date, setDate] = useState(today);
  const [openId, setOpenId] = useState<string | null>(null);
  const invalidateBookings = useInvalidateBookings();

  // The tabs stay mounted: the query re-reads when the tab comes back into view and every few
  // seconds while it is (a booking or an approval may be new). A failed refresh keeps the data.
  const query = useLiveQuery({
    queryKey: queryKeys.taken(userId ?? ''),
    enabled: userId !== null,
    queryFn: () => loadTaken(getSupabase()),
  });

  const weekKey = visibleRange(date, weekStart).from.getTime();
  const taken = query.data ?? null;
  const inWeek = useMemo(
    () =>
      taken ? inRange(taken.sessions, new Date(weekKey), new Date(weekKey + 7 * 86_400_000)) : [],
    [taken, weekKey],
  );

  // Once cancelled the booking drops out of the reload, which closes the detail.
  const openSession = taken?.sessions.find((s) => s.id === openId);
  const openBooking = taken?.bookings.find((b) => b.sessionId === openId);
  // Forget the open class once its booking is gone: otherwise booking the same class again
  // (from its page, without reloading) would pop the old detail open by itself.
  if (openId !== null && taken && !openBooking) setOpenId(null);

  if (!taken) {
    const failed = query.isError;
    return (
      <SectionPlaceholder
        title="Agenda"
        subtitle="Tus reservas."
        emptyTitle={failed ? 'No pudimos cargar tu agenda' : 'Cargando tu agenda'}
        emptyBody={failed ? 'Revisá tu conexión y volvé a entrar.' : 'Un momento…'}
      />
    );
  }

  const header = <ScreenHeader title="Agenda" subtitle="Tus reservas." />;
  if (taken.sessions.length === 0) {
    return (
      <Screen>
        {header}
        <InstallBanner />
        <Card>
          <EmptyState
            title="Todavía no hiciste reservas"
            body="Cuando reserves, las vas a ver acá, con su día y horario."
          />
          <View className="items-center">
            <ReserveClassButton businesses={taken.businesses} />
          </View>
        </Card>
        <TakenExtras taken={taken} showPrevious />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <InstallBanner />
      <ReserveClassButton businesses={taken.businesses} />
      <ClassViewToggle value={view} onChange={setView} />
      <CalendarNav
        date={date}
        mode={navMode}
        weekStart={weekStart}
        onPrevious={() => setDate(shiftDate(date, navMode, -1))}
        onNext={() => setDate(shiftDate(date, navMode, 1))}
        onToday={() => setDate(today())}
      />
      {view === 'calendar' ? (
        <AgendaCalendar
          sessions={inWeek}
          date={date}
          mode={mode}
          weekStart={weekStart}
          onPressSession={(session) => setOpenId(session.id)}
        />
      ) : (
        <SessionList
          sessions={inWeek}
          now={new Date()}
          empty={WEEK_EMPTY}
          onPressSession={(session) => setOpenId(session.id)}
        />
      )}
      <TakenExtras taken={taken} showPrevious={view === 'list'} />
      {openBooking && openSession?.taken ? (
        <TakenClassDetail
          key={openBooking.bookingId}
          booking={openBooking}
          businessSlug={openSession.taken.businessSlug}
          onChanged={invalidateBookings}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </Screen>
  );
}
