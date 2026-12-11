import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/ui/Button';
import { TextField } from '@/ui/TextField';

import {
  DEFAULT_VALIDITY_DAYS,
  parseWholeNumber,
  validatePack,
  type PackDraft,
  type PackErrors,
} from './pricingLogic';
import type { PackValues, PriceOption } from './pricingApi';

type PackFormProps = {
  /** The pack being edited, or null for a new one. */
  pack: PriceOption | null;
  /** Sizes of the other packs, to reject repeats. */
  takenQuantities: number[];
  onSave: (values: PackValues) => Promise<void>;
  onCancel: () => void;
};

function initialDraft(pack: PriceOption | null): PackDraft {
  if (!pack) return { quantity: '', price: '', validityDays: String(DEFAULT_VALIDITY_DAYS) };
  return {
    quantity: String(pack.quantity),
    price: String(pack.priceArs),
    validityDays: String(pack.validityDays ?? DEFAULT_VALIDITY_DAYS),
  };
}

/** Add / edit form for one pack: classes, total price and days until it expires. */
export function PackForm({ pack, takenQuantities, onSave, onCancel }: PackFormProps) {
  const [draft, setDraft] = useState<PackDraft>(() => initialDraft(pack));
  const [errors, setErrors] = useState<PackErrors>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = validatePack(draft, takenQuantities);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await onSave({
        quantity: parseWholeNumber(draft.quantity) ?? 0,
        priceArs: parseWholeNumber(draft.price) ?? 0,
        validityDays: parseWholeNumber(draft.validityDays) ?? 0,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-4 self-stretch">
      <TextField
        label="Cantidad de clases"
        value={draft.quantity}
        onChangeText={(quantity) => setDraft({ ...draft, quantity })}
        error={errors.quantity}
        keyboardType="number-pad"
        maxLength={3}
      />
      <TextField
        label="Precio total del pack (en pesos)"
        value={draft.price}
        onChangeText={(price) => setDraft({ ...draft, price })}
        error={errors.price}
        keyboardType="number-pad"
        maxLength={10}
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
