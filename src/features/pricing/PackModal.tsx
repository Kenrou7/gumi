import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { capitalize, phrase, type Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';

import { draftToValues, initialDraft, isDraftDirty } from './packDraft';
import { PackForm } from './PackForm';
import type { PackActions } from './PackMenu';
import type { PackValues, PriceOption } from './pricingApi';
import {
  classesLabel,
  formatArs,
  packName,
  packSummary,
  validatePack,
  type PackErrors,
} from './pricingLogic';

export type PackModalMode = 'view' | 'edit';

type PackModalProps = Pick<PackActions, 'onToggleActive' | 'onDelete'> & {
  /** The pack to show or edit; null creates a new one. */
  pack: PriceOption | null;
  initialMode: PackModalMode;
  /** Price of one single class, to show how much a pack saves; null when there is none. */
  singlePrice: number | null;
  /** What the shop sells ("clases") and who buys ("alumnos"). */
  bookable: Word;
  booker: Word;
  onSave: (values: PackValues) => Promise<void>;
  onClose: () => void;
};

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <Text className="font-body text-body text-ink">{value}</Text>
    </View>
  );
}

type DetailsProps = {
  pack: PriceOption;
  singlePrice: number | null;
  bookable: Word;
  booker: Word;
};

function PackDetails({ pack, singlePrice, bookable, booker }: DetailsProps) {
  return (
    <View className="gap-3">
      <Detail
        label={capitalize(bookable.plural)}
        value={classesLabel(pack.quantity, pack.peoplePerClass, bookable)}
      />
      <Detail label="Precio total" value={formatArs(pack.priceArs)} />
      <Detail
        label={phrase('Precio por {word}', bookable)}
        value={packSummary(
          singlePrice,
          pack.priceArs,
          pack.quantity,
          pack.peoplePerClass,
          bookable,
        )}
      />
      <Detail label="Vence a los" value={`${pack.validityDays} días`} />
      {pack.conditions ? <Detail label="Condiciones" value={pack.conditions} /> : null}
      <Detail
        label="Estado"
        value={
          pack.active
            ? phrase('Visible para tus {word}', booker, 2)
            : phrase('Desactivado: tus {word} no lo ven', booker, 2)
        }
      />
    </View>
  );
}

/** One modal for a pack: its full detail with the actions, or its form (edit / new). */
export function PackModal({
  pack,
  initialMode,
  singlePrice,
  bookable,
  booker,
  onSave,
  onToggleActive,
  onDelete,
  onClose,
}: PackModalProps) {
  const [mode, setMode] = useState<PackModalMode>(initialMode);
  const [draft, setDraft] = useState(() => initialDraft(pack));
  const [errors, setErrors] = useState<PackErrors>({});
  const [busy, setBusy] = useState(false);
  const editing = mode === 'edit';

  async function submit() {
    const found = validatePack(draft, bookable);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await onSave(draftToValues(draft));
    } finally {
      setBusy(false);
    }
  }

  function cancelEdit() {
    // Editing from "Más detalles" goes back to the detail; opened straight in edit it just closes.
    if (initialMode === 'view') {
      setDraft(initialDraft(pack));
      setErrors({});
      setMode('view');
    } else {
      onClose();
    }
  }

  const title = pack ? packName(pack, bookable) : 'Nuevo pack';
  return (
    <PanelModal
      onClose={busy ? () => undefined : editing ? cancelEdit : onClose}
      dirty={editing && isDraftDirty(draft, pack)}
    >
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        {title}
      </Text>
      {editing || !pack ? (
        <>
          <PackForm draft={draft} errors={errors} word={bookable} onChange={setDraft} />
          <View className="flex-row flex-wrap gap-2">
            <Button label="Aceptar" loading={busy} onPress={() => void submit()} />
            <Button label="Cancelar" variant="ghost" disabled={busy} onPress={cancelEdit} />
          </View>
        </>
      ) : (
        <>
          <PackDetails pack={pack} singlePrice={singlePrice} bookable={bookable} booker={booker} />
          <View className="flex-row flex-wrap items-center gap-2">
            <IconButton
              icon="pencil"
              label={`Editar ${packName(pack, bookable)}`}
              onPress={() => setMode('edit')}
            />
            <IconButton
              icon={pack.active ? 'eye-off-outline' : 'eye-outline'}
              label={`${pack.active ? 'Desactivar' : 'Activar'} ${packName(pack, bookable)}`}
              onPress={onToggleActive}
            />
            {onDelete ? (
              <IconButton
                icon="trash-outline"
                label={`Borrar ${packName(pack, bookable)}`}
                onPress={onDelete}
              />
            ) : null}
          </View>
          <Button label="Cerrar" variant="ghost" onPress={onClose} />
        </>
      )}
    </PanelModal>
  );
}
