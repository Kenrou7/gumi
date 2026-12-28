import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ConfirmModal } from '@/ui/ConfirmModal';
import { IconButton } from '@/ui/IconButton';
import { useToast } from '@/ui/toast/ToastProvider';

import {
  addException,
  availabilityErrorMessage,
  deleteException,
  loadAvailability,
  replaceWeekdayWindows,
  type Availability,
} from './availabilityApi';
import {
  WEEKDAY_NAMES,
  WEEK_ORDER,
  describeException,
  formatWindows,
  todayIso,
  type AvailabilityException,
  type ExceptionDraft,
  type Window,
} from './availabilityLogic';
import { ExceptionModal } from './ExceptionModal';
import { WeekdayModal } from './WeekdayModal';

type OpenPanel =
  | { kind: 'weekday'; weekday: number }
  | { kind: 'exception' }
  | { kind: 'delete'; exception: AvailabilityException };

/** "Disponibilidad" in Mi comercio: the weekly windows and the exceptions by date. */
export function AvailabilitySection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<OpenPanel | null>(null);
  const [busy, setBusy] = useState(false);
  const today = todayIso();

  const refresh = useCallback(
    async () => setAvailability(await loadAvailability(getSupabase(), businessId, todayIso())),
    [businessId],
  );

  useEffect(() => {
    let cancelled = false;
    loadAvailability(getSupabase(), businessId, todayIso())
      .then((loaded) => {
        if (cancelled) return;
        setAvailability(loaded);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer la disponibilidad', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, attempt]);

  /** Runs a write, then reloads; the database's verdict shows as a toast when it fails. */
  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    try {
      await action();
      await refresh();
      showToast(success, 'success');
      setOpen(null);
    } catch (error) {
      console.error('No se pudo guardar la disponibilidad', error);
      showToast(availabilityErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const saveWeekday = (weekday: number, windows: Window[]) =>
    run(
      () => replaceWeekdayWindows(getSupabase(), businessId, weekday, windows),
      'Guardamos las franjas.',
    );
  const saveException = (draft: ExceptionDraft) =>
    run(() => addException(getSupabase(), businessId, draft), 'Guardamos la excepción.');
  const removeException = (exception: AvailabilityException) =>
    run(() => deleteException(getSupabase(), exception.id), 'Borramos la excepción.');

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar la disponibilidad.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
      </Card>
    );
  }
  if (!availability) return null;

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Disponibilidad
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Las franjas de cada día de la semana en que se pueden reservar servicios. Ejemplo: viernes
        de 8:00 a 9:00 y de 16:00 a 20:00.
      </Text>
      {WEEK_ORDER.map((weekday) => {
        const name = WEEKDAY_NAMES[weekday] ?? '';
        return (
          <View
            key={weekday}
            className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3"
          >
            <View className="shrink grow gap-1">
              <Text className="font-bodyBold text-body text-ink">{name}</Text>
              <Text className="font-body text-caption text-inkSoft">
                {formatWindows(availability.weekly[weekday] ?? [])}
              </Text>
            </View>
            <IconButton
              icon="pencil"
              label={`Editar las franjas del ${name.toLowerCase()}`}
              onPress={() => setOpen({ kind: 'weekday', weekday })}
            />
          </View>
        );
      })}

      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        Excepciones por fecha
      </Text>
      {availability.exceptions.length === 0 ? (
        <Text className="font-body text-caption text-inkSoft">
          Sin excepciones. Sumá un día cerrado (feriado, vacaciones) o una franja extra.
        </Text>
      ) : null}
      {availability.exceptions.map((exception) => (
        <View
          key={exception.id}
          className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3"
        >
          <Text className="shrink grow font-body text-body text-ink">
            {describeException(exception)}
          </Text>
          <IconButton
            icon="trash-outline"
            label={`Borrar la excepción del ${describeException(exception)}`}
            onPress={() => setOpen({ kind: 'delete', exception })}
          />
        </View>
      ))}
      <Button
        label="Agregar excepción"
        icon="add"
        variant="secondary"
        onPress={() => setOpen({ kind: 'exception' })}
      />

      {open?.kind === 'weekday' ? (
        <WeekdayModal
          dayName={(WEEKDAY_NAMES[open.weekday] ?? '').toLowerCase()}
          windows={availability.weekly[open.weekday] ?? []}
          busy={busy}
          onSave={(windows) => void saveWeekday(open.weekday, windows)}
          onCancel={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'exception' ? (
        <ExceptionModal
          todayIso={today}
          existing={availability.exceptions}
          busy={busy}
          onSave={(draft) => void saveException(draft)}
          onCancel={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'delete' ? (
        <ConfirmModal
          title="¿Borrar la excepción?"
          message={describeException(open.exception)}
          confirmLabel="Sí, borrar"
          dismissLabel="No, dejarla"
          busy={busy}
          onConfirm={() => void removeException(open.exception)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </Card>
  );
}
