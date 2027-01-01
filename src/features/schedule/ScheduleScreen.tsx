import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, useWindowDimensions } from 'react-native';

import {
  applyAgendaFilter,
  inRange,
  mergeAgenda,
  showsFilter,
  type AgendaFilter,
} from '@/features/agenda/agendaLogic';
import { AgendaFilterControl } from '@/features/agenda/AgendaFilterControl';
import { TakenClassDetail } from '@/features/agenda/TakenClassDetail';
import { TakenExtras } from '@/features/agenda/TakenExtras';
import { loadTaken } from '@/features/agenda/takenApi';
import { useUserId } from '@/features/auth/AuthProvider';
import { loadMyBusiness } from '@/features/business/businessApi';
import { useViewMode } from '@/features/classView/viewMode';
import { SETUP_PARAM, setupTarget } from '@/features/readiness/readinessLogic';
import { InstallBanner } from '@/features/install/InstallBanner';
import { PlanPanelHeader } from '@/features/plans/PlanPanelHeader';
import { SetupChecklist } from '@/features/readiness/SetupChecklist';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { useReadiness, useRefreshReadiness } from '@/features/readiness/useReadiness';
import { SessionHistory } from '@/features/teacher/SessionHistory';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';
import { useColors } from '@/design/ThemeProvider';
import { bellClearance } from '@/ui/bellClearance';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { useWeekStart } from '@/features/calendar/calendarPrefs';

import { AgendaToolbar } from './AgendaToolbar';
import { AgendaCalendar } from './AgendaCalendar';
import { ClosedDays } from './ClosedDays';
import { loadClosedPeriods } from './closedDaysApi';
import { ClosedPeriodsContext } from './closedDaysContext';
import { CalendarNav } from './CalendarNav';
import { NextClassCard } from './NextClassCard';
import { PanelModal } from './PanelModal';
import { SessionDetail } from './SessionDetail';
import { SessionList, emptyWeek } from './SessionList';
import type { BookingMode } from '@/features/bookingMode/bookingModeLogic';

import { SlotForm } from './SlotForm';
import {
  cellToSlotDefaults,
  modeForWidth,
  shiftDate,
  toWallClock,
  visibleRange,
  type CalendarSession,
} from './calendarLogic';
import {
  ensureSessions,
  loadDefaultCapacity,
  loadMyInstructorId,
  loadSessionsInRange,
  loadSlots,
} from './scheduleApi';
import type { Slot, SlotDraft } from './scheduleLogic';

type Base = {
  businessId: string;
  instructorId: string;
  defaultCapacity: number;
  slots: Slot[];
  /** Free-hours shops only see the classes that stayed; new schedules are not added here. */
  bookingMode: BookingMode;
};

type SlotEditor = { slot: Slot | null; initial?: Partial<SlotDraft> };

async function loadBase(userId: string): Promise<Base | null> {
  const client = getSupabase();
  const business = await loadMyBusiness(client, userId);
  if (!business) return null;
  // Extend the horizon first so the calendar already includes the newest weeks.
  await ensureSessions(client, business.id);
  const [instructorId, defaultCapacity, slots] = await Promise.all([
    loadMyInstructorId(client, business.id, userId),
    loadDefaultCapacity(client, business.id),
    loadSlots(client, business.id),
  ]);
  return {
    businessId: business.id,
    instructorId,
    defaultCapacity,
    slots,
    bookingMode: business.bookingMode,
  };
}

/** "YYYY-MM-DD" of a wall-clock date (Buenos Aires fields). */
function dayIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function today(): Date {
  const wall = toWallClock(new Date());
  return new Date(wall.getFullYear(), wall.getMonth(), wall.getDate());
}

/** Small filled "+" next to the title: adding a schedule is occasional, so it stays compact. */
function AddSlotButton({ onPress, clearBell }: { onPress: () => void; clearBell: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Agregar horario"
      onPress={onPress}
      // On phones the floating bell sits at the top right: leave it its own space.
      style={clearBell ? bellClearance : undefined}
      className="h-touch w-touch items-center justify-center rounded-pill bg-raspberry"
      {...({ title: 'Agregar horario' } as object)}
    >
      <Ionicons name="add" size={26} color={colors.white} />
    </Pressable>
  );
}

/** Teacher's agenda: week/day calendar of the concrete classes, with the schedule editor on top. */
export function ScheduleScreen() {
  const userId = useUserId();
  const showToast = useToast();
  const { width } = useWindowDimensions();
  const mode = modeForWidth(width);
  const [view, setView] = useViewMode('teacher', userId);
  const [weekStart] = useWeekStart();
  // The list always covers the loaded week, so its arrows move by weeks.
  const navMode = view === 'list' ? 'week' : mode;
  const [date, setDate] = useState(today);
  const [selected, setSelected] = useState<CalendarSession | null>(null);
  const [editor, setEditor] = useState<SlotEditor | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [openTakenId, setOpenTakenId] = useState<string | null>(null);
  const [panel, setPanel] = useState<'closed' | 'history' | null>(null);
  const [filter, setFilter] = useState<AgendaFilter>('all');
  const queryClient = useQueryClient();
  const invalidateBookings = useInvalidateBookings();
  const readiness = useReadiness(userId !== null);
  const refreshReadiness = useRefreshReadiness();
  const router = useRouter();
  const opensNewClass =
    setupTarget(useLocalSearchParams<{ [SETUP_PARAM]?: string }>()[SETUP_PARAM]) === 'horario';

  const weekKey = visibleRange(date, weekStart).from.getTime();

  // The shop and its schedule change only by the teacher's own edits: no polling.
  const baseQuery = useQuery({
    queryKey: queryKeys.scheduleBase(userId ?? ''),
    enabled: userId !== null,
    queryFn: () => loadBase(userId ?? ''),
  });
  const base = baseQuery.data ?? null;
  const state = baseQuery.isError && !baseQuery.data ? 'failed' : null;
  const noBusiness = baseQuery.data === null;
  const businessId = base?.businessId;
  const vocabulary = useBusinessVocabulary(businessId);

  // "?abrir=horario" (from the "Para abrir reservas" links): open the new-class form once the
  // agenda is loaded, then drop the param so a reload or a later visit does not reopen it.
  const [openedFromLink, setOpenedFromLink] = useState(false);
  if (opensNewClass && businessId && !openedFromLink) {
    setOpenedFromLink(true);
    setEditor({ slot: null });
  }
  if (!opensNewClass && openedFromLink) setOpenedFromLink(false);
  useEffect(() => {
    if (openedFromLink) router.setParams({ [SETUP_PARAM]: undefined });
  }, [openedFromLink, router]);

  const sessionsQuery = useLiveQuery({
    queryKey: queryKeys.weekSessions(userId ?? '', businessId ?? '', weekKey),
    enabled: userId !== null && businessId !== undefined,
    // Argentina has no DST, so a week is exactly seven 24h days.
    queryFn: () =>
      loadSessionsInRange(
        getSupabase(),
        businessId ?? '',
        new Date(weekKey),
        new Date(weekKey + 7 * 86_400_000),
      ),
  });
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);

  const closedQuery = useQuery({
    queryKey: queryKeys.closedPeriods(userId ?? '', businessId ?? ''),
    enabled: userId !== null && businessId !== undefined,
    queryFn: () => loadClosedPeriods(getSupabase(), businessId ?? '', dayIso(today())),
  });
  if (closedQuery.isError) console.error('No pudimos cargar los días cerrados', closedQuery.error);
  const closedPeriods = useMemo(() => closedQuery.data ?? [], [closedQuery.data]);
  const sessionsError = sessionsQuery.isError ? sessionsQuery.errorUpdatedAt : 0;
  useEffect(() => {
    if (sessionsError) {
      showToast(
        phrase('No pudimos cargar l{a/o} {word} de esta semana.', vocabulary.bookable, 2),
        'error',
      );
    }
  }, [sessionsError, showToast, vocabulary.bookable]);

  // The classes this teacher takes as a student elsewhere; a failure just leaves them out.
  const taken = useLiveQuery({
    queryKey: queryKeys.taken(userId ?? ''),
    enabled: userId !== null,
    queryFn: () => loadTaken(getSupabase()),
  }).data;

  const weekTaken = useMemo(
    () => inRange(taken?.sessions ?? [], new Date(weekKey), new Date(weekKey + 7 * 86_400_000)),
    [taken, weekKey],
  );
  const filterShown = showsFilter(
    base !== null && base.slots.length > 0,
    (taken?.sessions.length ?? 0) > 0,
  );
  const openTakenSession = taken?.sessions.find((s) => s.id === openTakenId);
  const openTakenBooking = taken?.bookings.find((b) => b.sessionId === openTakenId);
  // Same as the student's Agenda: a cancelled booking must not leave its detail "armed".
  if (openTakenId !== null && taken && !openTakenBooking) setOpenTakenId(null);
  const shownSessions = useMemo(
    () => applyAgendaFilter(mergeAgenda(sessions, weekTaken), filterShown ? filter : 'all'),
    [sessions, weekTaken, filter, filterShown],
  );

  async function afterChange(message: string) {
    setSelected(null);
    setEditor(null);
    showToast(message, 'success');
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.scheduleBase(userId ?? '') }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.closedPeriods(userId ?? '', businessId ?? ''),
      }),
      invalidateBookings(),
      refreshReadiness(),
    ]);
  }

  const slotsById = useMemo(() => new Map(base?.slots.map((s) => [s.id, s])), [base?.slots]);

  /** A class I give opens its panel; one I take opens the student's detail (cancel, calendar). */
  function openSession(session: CalendarSession) {
    if (session.taken) setOpenTakenId(session.id);
    else setSelected(session);
  }

  function editSchedule(templateId: string) {
    const slot = slotsById.get(templateId);
    if (!slot) {
      showToast('Ese horario ya no existe.', 'error');
      return;
    }
    setSelected(null);
    setEditor({ slot });
  }

  if (state === 'failed') {
    return (
      <Screen>
        <ScreenHeader title="Agenda" />
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tu agenda.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void baseQuery.refetch()} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Agenda"
        action={
          base && base.bookingMode === 'fixed' ? (
            <AddSlotButton clearBell={mode !== 'week'} onPress={() => setEditor({ slot: null })} />
          ) : undefined
        }
      />
      <InstallBanner />
      {businessId ? <PlanPanelHeader businessId={businessId} /> : null}
      {noBusiness ? (
        <EmptyState
          title="Todavía no tenés comercio"
          body="Creá tu comercio para cargar horarios."
        />
      ) : null}
      {base ? (
        <>
          {readiness && base.bookingMode === 'fixed' ? (
            <SetupChecklist
              facts={readiness}
              vocabulary={vocabulary}
              onAddClass={() => setEditor({ slot: null })}
            />
          ) : null}
          <NextClassCard businessId={base.businessId} onOpen={setSelected} />
          <AgendaToolbar
            view={view}
            onViewChange={setView}
            filter={
              filterShown ? <AgendaFilterControl value={filter} onChange={setFilter} /> : null
            }
            wide={mode === 'week'}
            historyLabel={`Historial de ${vocabulary.bookable.plural}`}
            onClosedDays={() => setPanel('closed')}
            onHistory={() => setPanel('history')}
            nav={
              <CalendarNav
                date={date}
                mode={navMode}
                weekStart={weekStart}
                onPrevious={() => setDate(shiftDate(date, navMode, -1))}
                onNext={() => setDate(shiftDate(date, navMode, 1))}
                onToday={() => setDate(today())}
              />
            }
          />
          <ClosedPeriodsContext.Provider value={closedPeriods}>
            {view === 'calendar' ? (
              <AgendaCalendar
                sessions={shownSessions}
                date={date}
                mode={mode}
                weekStart={weekStart}
                onPressSession={openSession}
                onPressEmptyCell={(wall) =>
                  setEditor({ slot: null, initial: cellToSlotDefaults(wall) })
                }
              />
            ) : (
              <SessionList
                sessions={shownSessions}
                now={new Date()}
                empty={emptyWeek(vocabulary.bookable)}
                onPressSession={openSession}
              />
            )}
          </ClosedPeriodsContext.Provider>
          {base.slots.length === 0 ? (
            <Text className="font-body text-body text-inkSoft">
              {view === 'calendar'
                ? 'Todavía no cargaste horarios. Tocá un hueco del calendario o agregá el primero.'
                : 'Todavía no cargaste horarios. Agregá el primero.'}
            </Text>
          ) : null}
          {panel === 'closed' ? (
            <ClosedDays
              businessId={base.businessId}
              vocabulary={vocabulary}
              todayIso={dayIso(today())}
              periods={closedPeriods}
              onClose={() => setPanel(null)}
              onChanged={afterChange}
            />
          ) : null}

          {taken ? <TakenExtras taken={taken} showPrevious={view === 'list'} /> : null}

          {panel === 'history' ? (
            <SessionHistory businessId={base.businessId} onClose={() => setPanel(null)} />
          ) : null}

          {openTakenBooking && openTakenSession?.taken ? (
            <TakenClassDetail
              key={openTakenBooking.bookingId}
              booking={openTakenBooking}
              businessSlug={openTakenSession.taken.businessSlug}
              onChanged={invalidateBookings}
              onClose={() => setOpenTakenId(null)}
            />
          ) : null}
          {selected ? (
            <SessionDetail
              // Remount per class so the panel starts on its detail step.
              key={selected.id}
              // The fresh copy from the week's load keeps the counts right after a roster change.
              session={sessions.find((s) => s.id === selected.id) ?? selected}
              onRosterChanged={() => void invalidateBookings()}
              businessId={base.businessId}
              slot={selected.templateId ? slotsById.get(selected.templateId) : undefined}
              onClose={() => setSelected(null)}
              onEditSchedule={editSchedule}
              onChanged={afterChange}
            />
          ) : null}
          {editor ? (
            <PanelModal onClose={() => setEditor(null)} dirty={editorDirty}>
              <Text accessibilityRole="header" className="font-heading text-title text-ink">
                {editor.slot ? 'Editar horario' : 'Nuevo horario'}
              </Text>
              <SlotForm
                businessId={base.businessId}
                instructorId={base.instructorId}
                slot={editor.slot}
                initial={editor.initial}
                defaultCapacity={base.defaultCapacity}
                onDone={() =>
                  afterChange(editor.slot ? 'Guardamos el horario.' : 'Agregamos el horario.')
                }
                onCancel={() => setEditor(null)}
                onDirtyChange={setEditorDirty}
              />
            </PanelModal>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
