import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Avatar } from '@/ui/Avatar';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadPriceOptions } from '@/features/pricing/pricingApi';
import { formatArs } from '@/features/pricing/pricingLogic';

import { PendingActions } from './PendingActions';
import {
  addOverCapacity,
  loadRoster,
  loadStudents,
  markAttendance,
  type RosterEntry,
  type StudentOverview,
} from './teacherApi';
import {
  approvalOptions,
  bookingWho,
  describeTeacherError,
  rosterStatusLabels,
  seatsLabel,
  type ApprovalOption,
} from './teacherLogic';

type Props = {
  sessionId: string;
  businessId: string;
  capacity: number;
  /** Someone was approved, added or marked: the agenda's counts and initials are stale. */
  onChanged?: () => void;
  /** The roster was (re)loaded: how many people it lists, so the caller can check its own count. */
  onLoaded?: (count: number) => void;
  /** Attendance can only be marked once the class has started. */
  started: boolean;
  /** Adding someone is for classes that haven't ended. */
  open: boolean;
};

/**
 * Who is coming to one class: status of each, approve pending ones, mark
 * present/absent and add people above the capacity.
 */
export function RosterPanel({
  sessionId,
  businessId,
  capacity,
  onChanged,
  onLoaded,
  started,
  open,
}: Props) {
  const showToast = useToast();
  const { booker, bookable } = useBusinessVocabulary(businessId);
  // Latest callback in a ref so a new function identity doesn't reload the roster.
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });
  const userId = useUserId() ?? '';
  const rosterQuery = useLiveQuery({
    queryKey: queryKeys.roster(userId, sessionId),
    enabled: userId !== '',
    queryFn: () => loadRoster(getSupabase(), sessionId),
  });
  const roster: RosterEntry[] | null = rosterQuery.data ?? null;
  const [students, setStudents] = useState<StudentOverview[] | null>(null);
  const [options, setOptions] = useState<ApprovalOption[]>([]);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const invalidateBookings = useInvalidateBookings();
  const reload = useCallback(async () => {
    await invalidateBookings();
  }, [invalidateBookings]);

  useEffect(() => {
    if (!rosterQuery.isError || roster !== null) return;
    console.error('No se pudo cargar la lista de la clase', rosterQuery.error);
    showToast('No pudimos cargar quién viene.', 'error');
  }, [rosterQuery.isError, rosterQuery.error, roster, showToast]);

  useEffect(() => {
    // The agenda counts places, not bookings: a couple takes two.
    if (roster) onLoadedRef.current?.(roster.reduce((places, entry) => places + entry.seats, 0));
  }, [roster]);

  useEffect(() => {
    loadPriceOptions(getSupabase(), businessId)
      .then((prices) => setOptions(approvalOptions(prices, formatArs, bookable)))
      .catch((error) => console.error('No se pudieron cargar los precios', error));
  }, [businessId, bookable]);

  async function act(action: () => Promise<void>, message?: string) {
    setBusy(true);
    try {
      await action();
      if (message) showToast(message, 'success');
      await reload();
      onChanged?.();
    } catch (error) {
      console.error('No se pudo actualizar la lista', error);
      showToast(describeTeacherError(error, bookable), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function startAdding() {
    setAdding(true);
    try {
      setStudents(await loadStudents(getSupabase(), businessId));
    } catch (error) {
      console.error('No se pudo cargar los alumnos', error);
      showToast(`No pudimos cargar tus ${booker.plural}.`, 'error');
      setAdding(false);
    }
  }

  const labels = rosterStatusLabels(roster ?? [], capacity);
  const booked = new Set((roster ?? []).map((entry) => entry.userId));
  const needle = search.trim().toLowerCase();
  const candidates = (students ?? []).filter(
    (student) =>
      !student.blocked &&
      !booked.has(student.userId) &&
      student.fullName.toLowerCase().includes(needle),
  );

  return (
    <View className="gap-3 self-stretch rounded-card bg-sunken p-4">
      {roster === null ? (
        <Text className="font-body text-small text-inkSoft">Cargando…</Text>
      ) : roster.length === 0 ? (
        <Text className="font-body text-small text-inkSoft">Todavía no hay nadie anotado.</Text>
      ) : (
        roster.map((entry, index) => (
          <View key={entry.bookingId} className="gap-2">
            <View className="flex-row items-center gap-3">
              <Avatar fullName={entry.fullName} path={entry.avatarPath} size={32} enlargeable />
              <Text className="flex-1 font-bodyStrong text-body text-ink">
                {bookingWho(entry.fullName, entry.seats, entry.companionName)} ·{' '}
                <Text className="text-inkSoft">
                  {[seatsLabel(entry.seats), labels[index]].filter(Boolean).join(' · ')}
                </Text>
              </Text>
            </View>
            {entry.status === 'pending' ? (
              <PendingActions
                bookingId={entry.bookingId}
                fullName={entry.fullName}
                options={options}
                credits={entry.credits}
                onResolved={async (message) => {
                  showToast(message, 'success');
                  await reload();
                  onChanged?.();
                }}
              />
            ) : null}
            {started && entry.status !== 'pending' ? (
              <View className="flex-row gap-2">
                <Button
                  label="Presente"
                  variant={entry.status === 'attended' ? 'primary' : 'secondary'}
                  disabled={busy}
                  accessibilityHint={`Marca a ${entry.fullName} como presente`}
                  onPress={() =>
                    void act(() => markAttendance(getSupabase(), entry.bookingId, true))
                  }
                />
                <Button
                  label="Ausente"
                  variant={entry.status === 'no_show' ? 'primary' : 'secondary'}
                  disabled={busy}
                  accessibilityHint={`Marca a ${entry.fullName} como ausente`}
                  onPress={() =>
                    void act(() => markAttendance(getSupabase(), entry.bookingId, false))
                  }
                />
              </View>
            ) : null}
          </View>
        ))
      )}

      {open ? (
        <Button
          label={phrase('Anotar a {una/un} {word}', booker)}
          variant="ghost"
          onPress={() => void startAdding()}
          accessibilityHint={phrase('Funciona aunque {la/el} {word} esté {llena/lleno}', bookable)}
        />
      ) : null}
      {adding ? (
        <PanelModal onClose={busy ? () => undefined : () => setAdding(false)}>
          <ModalHeader
            title={phrase('Anotar a {una/un} {word}', booker)}
            disabled={busy}
            onClose={() => setAdding(false)}
          />
          <TextField
            label={`Buscar ${booker.singular}`}
            clearLabel="Borrar búsqueda"
            value={search}
            onChangeText={setSearch}
          />
          {students === null ? (
            <Text className="font-body text-small text-inkSoft">Cargando…</Text>
          ) : candidates.length === 0 ? (
            <Text className="font-body text-small text-inkSoft">
              No hay {booker.plural} para anotar.
            </Text>
          ) : (
            candidates.slice(0, 8).map((student) => (
              <View key={student.userId} className="gap-1">
                <Text className="font-bodyStrong text-body text-ink">{student.fullName}</Text>
                <View className="flex-row gap-2">
                  {student.credits > 0 ? (
                    <Button
                      label="Anotar (descuenta 1)"
                      disabled={busy}
                      onPress={() =>
                        void act(
                          () => addOverCapacity(getSupabase(), sessionId, student.userId, true),
                          `Anotamos a ${student.fullName}.`,
                        )
                      }
                    />
                  ) : null}
                  <Button
                    label="Anotar sin cobrar"
                    variant="secondary"
                    disabled={busy}
                    onPress={() =>
                      void act(
                        () => addOverCapacity(getSupabase(), sessionId, student.userId, false),
                        `Anotamos a ${student.fullName}.`,
                      )
                    }
                  />
                </View>
              </View>
            ))
          )}
        </PanelModal>
      ) : null}
    </View>
  );
}
