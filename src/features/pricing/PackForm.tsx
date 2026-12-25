import { View } from 'react-native';

import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { PriceField } from '@/ui/PriceField';
import { TextField } from '@/ui/TextField';

import {
  MAX_CONDITIONS_LENGTH,
  MAX_NAME_LENGTH,
  type PackDraft,
  type PackErrors,
} from './pricingLogic';

type PackFormProps = {
  draft: PackDraft;
  errors: PackErrors;
  word: Word;
  onChange: (draft: PackDraft) => void;
};

/** Fields of one pack: name, optional conditions, classes, people, total price and expiry. */
export function PackForm({ draft, errors, word, onChange }: PackFormProps) {
  return (
    <View className="gap-4 self-stretch">
      <TextField
        label="Nombre del pack"
        hint='Si lo dejás vacío se llama "Pack de n". Ejemplo: Promo verano.'
        value={draft.name}
        onChangeText={(name) => onChange({ ...draft, name })}
        error={errors.name}
        maxLength={MAX_NAME_LENGTH + 10}
      />
      <TextField
        label="Condiciones (opcional)"
        hint="Un pack con condiciones se muestra aparte, como pack especial. Ejemplo: Válido de lunes a viernes."
        value={draft.conditions}
        onChangeText={(conditions) => onChange({ ...draft, conditions })}
        error={errors.conditions}
        multiline
        maxLength={MAX_CONDITIONS_LENGTH + 20}
      />
      <TextField
        label={`Cantidad de ${word.plural}`}
        value={draft.quantity}
        onChangeText={(quantity) => onChange({ ...draft, quantity })}
        error={errors.quantity}
        keyboardType="number-pad"
        maxLength={3}
      />
      <TextField
        label={phrase('Personas por {word}', word)}
        hint="1 es lo común. Poné 2 para un pack de pareja: con cada crédito van dos personas y se reservan dos lugares. Un pack para varias personas se muestra aparte, como pack especial."
        value={draft.peoplePerClass}
        onChangeText={(peoplePerClass) => onChange({ ...draft, peoplePerClass })}
        error={errors.peoplePerClass}
        keyboardType="number-pad"
        maxLength={2}
      />
      <PriceField
        label="Precio total del pack (en pesos)"
        value={draft.price}
        onChangeText={(price) => onChange({ ...draft, price })}
        error={errors.price}
        maxDecimals={0}
      />
      <TextField
        label="Vence a los (días)"
        hint="Se cuentan desde la compra."
        value={draft.validityDays}
        onChangeText={(validityDays) => onChange({ ...draft, validityDays })}
        error={errors.validityDays}
        keyboardType="number-pad"
        maxLength={3}
      />
    </View>
  );
}
