import { useState } from 'react';
import { Text, View } from 'react-native';

import { formatArs } from '@/features/pricing/pricingLogic';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { PriceField } from '@/ui/PriceField';
import { TextField } from '@/ui/TextField';

import {
  DEFAULT_DURATION_MINUTES,
  MAX_SERVICE_NAME_LENGTH,
  draftToInput,
  formatDuration,
  validateService,
  type ServiceDraft,
  type ServiceErrors,
  type ServiceInput,
} from './serviceLogic';
import type { ServiceActions } from './ServiceMenu';
import type { Service } from './servicesApi';

export type ServiceModalMode = 'view' | 'edit';

type ServiceModalProps = Pick<ServiceActions, 'onToggleActive' | 'onDelete'> & {
  /** The service to show or edit; null creates a new one. */
  service: Service | null;
  initialMode: ServiceModalMode;
  onSave: (input: ServiceInput) => Promise<void>;
  onClose: () => void;
};

function initialDraft(service: Service | null): ServiceDraft {
  if (!service) return { name: '', durationMinutes: String(DEFAULT_DURATION_MINUTES), price: '' };
  return {
    name: service.name,
    durationMinutes: String(service.durationMinutes),
    price: String(service.priceArs),
  };
}

function isDirty(draft: ServiceDraft, service: Service | null): boolean {
  const start = initialDraft(service);
  return (Object.keys(start) as (keyof ServiceDraft)[]).some((key) => start[key] !== draft[key]);
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <Text className="font-body text-body text-ink">{value}</Text>
    </View>
  );
}

type FormProps = {
  draft: ServiceDraft;
  errors: ServiceErrors;
  onChange: (d: ServiceDraft) => void;
};

function ServiceForm({ draft, errors, onChange }: FormProps) {
  return (
    <View className="gap-4 self-stretch">
      <TextField
        label="Nombre del servicio"
        hint="Ejemplo: Alfarería inicial."
        value={draft.name}
        onChangeText={(name) => onChange({ ...draft, name })}
        error={errors.name}
        maxLength={MAX_SERVICE_NAME_LENGTH + 10}
      />
      <TextField
        label="Duración (en minutos)"
        hint="De a 5 minutos. Ejemplo: 90 es 1 h 30 min."
        value={draft.durationMinutes}
        onChangeText={(durationMinutes) => onChange({ ...draft, durationMinutes })}
        error={errors.durationMinutes}
        keyboardType="number-pad"
        maxLength={3}
      />
      <PriceField
        label="Precio (en pesos)"
        value={draft.price}
        onChangeText={(price) => onChange({ ...draft, price })}
        error={errors.price}
        maxDecimals={0}
      />
    </View>
  );
}

/** One modal for a service: its detail with the actions, or its form (edit / new). */
export function ServiceModal({
  service,
  initialMode,
  onSave,
  onToggleActive,
  onDelete,
  onClose,
}: ServiceModalProps) {
  const [mode, setMode] = useState<ServiceModalMode>(initialMode);
  const [draft, setDraft] = useState(() => initialDraft(service));
  const [errors, setErrors] = useState<ServiceErrors>({});
  const [busy, setBusy] = useState(false);
  const editing = mode === 'edit';

  async function submit() {
    const found = validateService(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await onSave(draftToInput(draft));
    } finally {
      setBusy(false);
    }
  }

  function cancelEdit() {
    // Editing from "Más detalles" goes back to the detail; opened straight in edit it just closes.
    if (initialMode === 'view') {
      setDraft(initialDraft(service));
      setErrors({});
      setMode('view');
    } else {
      onClose();
    }
  }

  return (
    <PanelModal
      onClose={busy ? () => undefined : editing ? cancelEdit : onClose}
      dirty={editing && isDirty(draft, service)}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text accessibilityRole="header" className="shrink font-heading text-title text-ink">
          {service ? service.name : 'Nuevo servicio'}
        </Text>
        {editing || !service ? null : <IconButton icon="close" label="Cerrar" onPress={onClose} />}
      </View>
      {editing || !service ? (
        <>
          <ServiceForm draft={draft} errors={errors} onChange={setDraft} />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Aceptar" loading={busy} onPress={() => void submit()} />
            <Button label="Cancelar" variant="ghost" disabled={busy} onPress={cancelEdit} />
          </View>
        </>
      ) : (
        <>
          <Detail label="Duración" value={formatDuration(service.durationMinutes)} />
          <Detail label="Precio" value={formatArs(service.priceArs)} />
          <Detail
            label="Estado"
            value={
              service.active ? 'Visible para tus clientes' : 'Desactivado: tus clientes no lo ven'
            }
          />
          <View className="flex-row flex-wrap items-center gap-2">
            <IconButton
              icon="pencil"
              label={`Editar ${service.name}`}
              onPress={() => setMode('edit')}
            />
            <IconButton
              icon={service.active ? 'eye-off-outline' : 'eye-outline'}
              label={`${service.active ? 'Desactivar' : 'Activar'} ${service.name}`}
              onPress={onToggleActive}
            />
            <IconButton icon="trash-outline" label={`Borrar ${service.name}`} onPress={onDelete} />
          </View>
        </>
      )}
    </PanelModal>
  );
}
