import { useState } from 'react';
import { Text, View } from 'react-native';

import { useToast } from '@/ui/toast/ToastProvider';
import { EditModal } from '@/ui/EditModal';
import { IconButton } from '@/ui/IconButton';
import { QuantityStepper } from '@/ui/QuantityStepper';
import { phrase } from '@/features/vocabulary/vocabulary';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { getSupabase } from '@/lib/supabase/client';

import { MAX_PREP_MINUTES, PREP_STEP_MINUTES, validateSchedulingRules } from './serviceLogic';
import { saveSchedulingRules, type SchedulingRules } from './servicesApi';

type Props = {
  businessId: string;
  rules: SchedulingRules;
  onSaved: (rules: SchedulingRules) => void;
};

const formatMinutes = (minutes: number) => `${minutes} min`;

/** Preparation time of the shop: read-only text with a pencil to edit it with − / +. */
export function SchedulingRulesField({ businessId, rules, onSaved }: Props) {
  const showToast = useToast();
  const { bookable } = useBusinessVocabulary(businessId);
  const [editing, setEditing] = useState(false);
  const [prepMinutes, setPrepMinutes] = useState(rules.prepMinutes);
  const [busy, setBusy] = useState(false);

  function open() {
    setPrepMinutes(rules.prepMinutes);
    setEditing(true);
  }

  async function save() {
    const next: SchedulingRules = { prepMinutes };
    if (Object.keys(validateSchedulingRules(next)).length > 0) return;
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
      {editing ? (
        <EditModal
          title="Horarios"
          busy={busy}
          dirty={prepMinutes !== rules.prepMinutes}
          onAccept={() => void save()}
          onCancel={() => setEditing(false)}
        >
          <QuantityStepper
            label="Preparación"
            value={prepMinutes}
            min={0}
            max={MAX_PREP_MINUTES}
            step={PREP_STEP_MINUTES}
            format={formatMinutes}
            typeable
            onChange={setPrepMinutes}
          />
          <Text className="font-body text-caption text-inkSoft">
            {phrase(
              'Tiempo que se bloquea después de cada {word}. Dejalo en 0 si no lo necesitás.',
              bookable,
            )}
          </Text>
        </EditModal>
      ) : null}
    </View>
  );
}
