import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { SignOutButton } from '@/features/auth/SignOutButton';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { adjustCredits, loadStudents, type StudentOverview } from './teacherApi';
import {
  creditsLabel,
  DEFAULT_PACK_DAYS,
  describeTeacherError,
  validateAdjustment,
  type AdjustmentDraft,
} from './teacherLogic';
import { useBusinessData } from './useAsyncData';

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: 'numeric',
  month: 'short',
});

function expiryText(student: StudentOverview): string {
  if (student.credits <= 0 || !student.nextExpiry) return 'Sin créditos vigentes';
  return `Vence el ${dateFormat.format(new Date(student.nextExpiry)).replace(/\./g, '')}`;
}

type AdjustFormProps = {
  businessId: string;
  student: StudentOverview;
  onDone: () => Promise<void>;
  onCancel: () => void;
};

/** Manual +/- credits with a mandatory reason; it lands in the ledger. */
function AdjustForm({ businessId, student, onDone, onCancel }: AdjustFormProps) {
  const showToast = useToast();
  const [draft, setDraft] = useState<AdjustmentDraft>({ delta: '', note: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof AdjustmentDraft, string>>>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const { value, errors: found } = validateAdjustment(draft);
    setErrors(found);
    if (!value) return;
    setBusy(true);
    try {
      await adjustCredits(getSupabase(), businessId, student.userId, value, DEFAULT_PACK_DAYS);
      showToast(`Ajustamos los créditos de ${student.fullName}.`, 'success');
      await onDone();
    } catch (error) {
      console.error('No se pudo ajustar los créditos', error);
      showToast(describeTeacherError(error), 'error');
      setBusy(false);
    }
  }

  return (
    <View className="gap-3 self-stretch">
      <TextField
        label="Cantidad (+ suma, − resta)"
        hint={`Los que sumás vencen en ${DEFAULT_PACK_DAYS} días.`}
        keyboardType="numbers-and-punctuation"
        value={draft.delta}
        error={errors.delta}
        onChangeText={(delta) => setDraft({ ...draft, delta })}
      />
      <TextField
        label="Motivo"
        value={draft.note}
        error={errors.note}
        onChangeText={(note) => setDraft({ ...draft, note })}
      />
      <View className="flex-row gap-2">
        <Button label="Guardar ajuste" loading={busy} onPress={() => void save()} />
        <Button label="Volver" variant="ghost" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

/** Students with their remaining credits and expiry; adjust them by hand. */
export function StudentsScreen() {
  const [adjusting, setAdjusting] = useState<string | null>(null);
  const load = useCallback((businessId: string) => loadStudents(getSupabase(), businessId), []);
  const { state, reload } = useBusinessData(load);

  return (
    <Screen>
      <ScreenHeader
        title="Alumnos"
        subtitle="Créditos y vencimientos."
        action={<SignOutButton />}
      />
      {state.status === 'failed' ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tus alumnos.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
        </Card>
      ) : null}
      {state.status === 'no-business' ? (
        <EmptyState title="Todavía no tenés comercio" body="Creá tu comercio para sumar alumnos." />
      ) : null}
      {state.status === 'ready' && state.data.length === 0 ? (
        <EmptyState
          title="Todavía no tenés alumnos"
          body="Compartí el link de tu comercio para que se sumen."
          flavor="mintSoft"
        />
      ) : null}
      {state.status === 'ready'
        ? state.data.map((student) => (
            <Card key={student.userId}>
              <View className="flex-row items-center justify-between gap-3 self-stretch">
                <View className="flex-1 gap-1">
                  <Text className="font-bodyBold text-body text-ink">{student.fullName}</Text>
                  <Text className="font-body text-small text-inkSoft">{expiryText(student)}</Text>
                </View>
                <Text className="font-heading text-title text-raspberry">
                  {creditsLabel(student.credits)}
                </Text>
              </View>
              {adjusting === student.userId ? (
                <AdjustForm
                  businessId={state.businessId}
                  student={student}
                  onCancel={() => setAdjusting(null)}
                  onDone={async () => {
                    setAdjusting(null);
                    await reload();
                  }}
                />
              ) : (
                <Button
                  label="Ajustar créditos"
                  variant="secondary"
                  onPress={() => setAdjusting(student.userId)}
                />
              )}
            </Card>
          ))
        : null}
    </Screen>
  );
}
