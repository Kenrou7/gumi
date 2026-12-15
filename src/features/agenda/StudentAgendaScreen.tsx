import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { useWeekStart } from '@/features/calendar/calendarPrefs';
import { ClassViewToggle } from '@/features/classView/ClassViewToggle';
import { useViewMode } from '@/features/classView/viewMode';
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
import { getSupabase } from '@/lib/supabase/client';

import { inRange } from './agendaLogic';
import { ReserveClassButton } from './ReserveClassButton';
import { loadTaken, type Taken } from './takenApi';

type State = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; taken: Taken };

function today(): Date {
  const wall = toWallClock(new Date());
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate());
}

const WEEK_EMPTY = {
  title: 'No tenés clases en esta semana',
  body: 'Probá con otra semana o reservá una clase.',
};

/** Student's Agenda: the classes booked (confirmed and pending) in every shop they belong to. */
export function StudentAgendaScreen() {
  const userId = useUserId();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const mode = modeForWidth(width);
  const [view, setView] = useViewMode('student', userId);
  const [weekStart] = useWeekStart();
  const navMode = view === 'list' ? 'week' : mode;
  const [date, setDate] = useState(today);
  const [state, setState] = useState<State>({ status: 'loading' });

  // The tabs stay mounted: reload every time the tab comes back into focus (a booking may be new).
  useFocusEffect(
    useCallback(() => {
      let stale = false;
      loadTaken(getSupabase())
        .then((taken) => {
          if (!stale) setState({ status: 'ready', taken });
        })
        .catch((error: unknown) => {
          console.error('No se pudo cargar la agenda del alumno', error);
          if (!stale)
            setState((current) => (current.status === 'ready' ? current : { status: 'failed' }));
        });
      return () => {
        stale = true;
      };
    }, []),
  );

  const weekKey = visibleRange(date, weekStart).from.getTime();
  const taken = state.status === 'ready' ? state.taken : null;
  const inWeek = useMemo(
    () =>
      taken ? inRange(taken.sessions, new Date(weekKey), new Date(weekKey + 7 * 86_400_000)) : [],
    [taken, weekKey],
  );

  if (!taken) {
    const failed = state.status === 'failed';
    return (
      <SectionPlaceholder
        title="Agenda"
        subtitle="Tus clases reservadas."
        emptyTitle={failed ? 'No pudimos cargar tu agenda' : 'Cargando tu agenda'}
        emptyBody={failed ? 'Revisá tu conexión y volvé a entrar.' : 'Un momento…'}
      />
    );
  }

  const header = <ScreenHeader title="Agenda" subtitle="Tus clases reservadas." />;
  if (taken.sessions.length === 0) {
    return (
      <Screen>
        {header}
        <Card>
          <EmptyState
            title="Todavía no reservaste clases"
            body="Cuando reserves, las vas a ver acá, con su día y horario."
          />
          <View className="items-center">
            <ReserveClassButton businesses={taken.businesses} />
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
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
          // The class detail is Mis turnos for now.
          onPressSession={() => router.push('/alumno/turnos')}
        />
      ) : (
        <SessionList
          sessions={inWeek}
          now={new Date()}
          empty={WEEK_EMPTY}
          onPressSession={() => router.push('/alumno/turnos')}
        />
      )}
      <Text className="font-body text-caption text-inkSoft">
        Tocá una clase para verla en Mis turnos.
      </Text>
    </Screen>
  );
}
