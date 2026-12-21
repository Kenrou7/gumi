import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/ui/Button';
import { PriceField } from '@/ui/PriceField';
import { TextField } from '@/ui/TextField';

import {
  DEFAULT_VALIDITY_DAYS,
  MAX_CONDITIONS_LENGTH,
  MAX_NAME_LENGTH,
  defaultPackName,
  parseWholeNumber,
  validatePack,
  type PackDraft,
  type PackErrors,
} from './pricingLogic';
import type { PackValues, PriceOption } from './pricingApi';

type PackFormProps = {
  /** The pack being edited, or null for a new one. */
  pack: PriceOption | null;
  onSave: (values: PackValues) => Promise<void>;
  onCancel: () => void;
};

function initialDraft(pack: PriceOption | null): PackDraft {
  if (!pack) {
    return {
      name: '',
      conditions: '',
      quantity: '',
      price: '',
      validityDays: String(DEFAULT_VALIDITY_DAYS),
      peoplePerClass: '1',
    };
  }
  return {
    name: pack.name,
    conditions: pack.conditions ?? '',
    quantity: String(pack.quantity),
    price: String(pack.priceArs),
    validityDays: String(pack.validityDays ?? DEFAULT_VALIDITY_DAYS),
    peoplePerClass: String(pack.peoplePerClass),
  };
}

/** Add / edit form for one pack: name, optional conditions, classes, total price and expiry. */
export function PackForm({ pack, onSave, onCancel }: PackFormProps) {
  const [draft, setDraft] = useState<PackDraft>(() => initialDraft(pack));
  const [errors, setErrors] = useState<PackErrors>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = validatePack(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const quantity = parseWholeNumber(draft.quantity) ?? 0;
    setBusy(true);
    try {
      await onSave({
        name: draft.name.trim() || defaultPackName(quantity),
        conditions: draft.conditions.trim() || null,
        quantity,
        priceArs: parseWholeNumber(draft.price) ?? 0,
        validityDays: parseWholeNumber(draft.validityDays) ?? 0,
        peoplePerClass: parseWholeNumber(draft.peoplePerClass) ?? 1,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-4 self-stretch">
      <TextField
        label="Nombre del pack"
        hint='Si lo dejás vacío se llama "Pack de n". Ejemplo: Promo verano.'
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
        error={errors.name}
        maxLength={MAX_NAME_LENGTH + 10}
      />
      <TextField
        label="Condiciones (opcional)"
        hint="Un pack con condiciones se muestra aparte, como pack especial. Ejemplo: Válido de lunes a viernes."
        value={draft.conditions}
        onChangeText={(conditions) => setDraft({ ...draft, conditions })}
        error={errors.conditions}
        multiline
        maxLength={MAX_CONDITIONS_LENGTH + 20}
      />
      <TextField
        label="Cantidad de clases"
        value={draft.quantity}
        onChangeText={(quantity) => setDraft({ ...draft, quantity })}
        error={errors.quantity}
        keyboardType="number-pad"
        maxLength={3}
      />
      <TextField
        label="Personas por clase"
        hint="1 es lo común. Poné 2 para un pack de pareja: con cada crédito van dos personas y se reservan dos lugares. Un pack para varias personas se muestra aparte, como pack especial."
        value={draft.peoplePerClass}
        onChangeText={(peoplePerClass) => setDraft({ ...draft, peoplePerClass })}
        error={errors.peoplePerClass}
        keyboardType="number-pad"
        maxLength={2}
      />
      <PriceField
        label="Precio total del pack (en pesos)"
        value={draft.price}
        onChangeText={(price) => setDraft({ ...draft, price })}
        error={errors.price}
        maxDecimals={0}
      />
      <TextField
        label="Vence a los (días)"
        hint="Se cuentan desde la compra."
        value={draft.validityDays}
        onChangeText={(validityDays) => setDraft({ ...draft, validityDays })}
        error={errors.validityDays}
        keyboardType="number-pad"
        maxLength={3}
      />
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={pack ? 'Guardar pack' : 'Agregar pack'}
          loading={busy}
          onPress={() => void submit()}
        />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} />
      </View>
    </View>
  );
}
