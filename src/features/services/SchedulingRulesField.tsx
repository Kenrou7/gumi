import { useState } from 'react';
import { Text, View } from 'react-native';

import { useToast } from '@/ui/toast/ToastProvider';
import { EditModal } from '@/ui/EditModal';
import { IconButton } from '@/ui/IconButton';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { DurationField } from '@/ui/DurationField';
import { QUICK_PREP_MINUTES } from '@/ui/durationLogic';
import { getSupabase } from '@/lib/supabase/client';

import {
  SLOT_STEP_OPTIONS,
  validateSchedulingRules,
  type SchedulingRulesDraft,
  type SchedulingRulesErrors,
} from './serviceLogic';
import { saveSchedulingRules, type SchedulingRules } from './servicesApi';

type Props = {
  businessId: string;
  rules: SchedulingRules;
  onSaved: (rules: SchedulingRules) => void;
};

function toDraft(rules: SchedulingRules): SchedulingRulesDraft {
  return { prepMinutes: String(rules.prepMinutes), slotStep: rules.slotStep };
}

/** Preparation time and start-time grid of the shop: read-only text with a pencil to edit. */
export function SchedulingRulesField({ businessId, rules, onSaved }: Props) {
  const showToast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => toDraft(rules));
  const [errors, setErrors] = useState<SchedulingRulesErrors>({});
  const [busy, setBusy] = useState(false);

  function open() {
    setDraft(toDraft(rules));
    setErrors({});
    setEditing(true);
  }

  async function save() {
    const found = validateSchedulingRules(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const next: SchedulingRules = {
      prepMinutes: Number(draft.prepMinutes),
      slotStep: draft.slotStep,
    };
    setBusy(true);
    try {
      await saveSchedulingRules(getSupabase(), businessId, next);
      onSaved(next);
      setEditing(false);
      showToast('Guardamos los horarios.', 'success');
    } catch (error) {
      console.error('No se pudieron guardar las reglas de horarios', error);
      showToast('No pudimos guardar los horarios. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const dirty =
    draft.prepMinutes !== String(rules.prepMinutes) || draft.slotStep !== rules.slotStep;
  return (
    <View className="gap-1 self-stretch">
      <View className="flex-row items-center justify-between gap-2">
        <Text accessibilityRole="header" className="shrink font-bodyBold text-lead text-ink">
          Horarios
        </Text>
        <IconButton icon="pencil" label="Editar los horarios" onPress={open} />
      </View>
      <Text className="font-body text-body text-ink">
        Preparación: {rules.prepMinutes} min después de cada servicio
      </Text>
      <Text className="font-body text-body text-ink">
        Horarios de inicio: cada {rules.slotStep} min
      </Text>
      {editing ? (
        <EditModal
          title="Horarios"
          busy={busy}
          dirty={dirty}
          onAccept={() => void save()}
          onCancel={() => setEditing(false)}
        >
          <DurationField
            label="Preparación"
            hint="Tiempo que se bloquea después de cada servicio. Elegí 0 min si no lo necesitás."
            value={draft.prepMinutes}
            onChange={(prepMinutes) => setDraft({ ...draft, prepMinutes })}
            options={QUICK_PREP_MINUTES}
            error={errors.prepMinutes}
          />
          <SegmentedControl
            label="Horarios de inicio"
            options={SLOT_STEP_OPTIONS.map((step) => ({
              value: String(step),
              label: `Cada ${step} minutos`,
              text: `Cada ${step} min`,
            }))}
            value={String(draft.slotStep)}
            onChange={(value) => setDraft({ ...draft, slotStep: value === '15' ? 15 : 30 })}
          />
        </EditModal>
      ) : null}
    </View>
  );
}
