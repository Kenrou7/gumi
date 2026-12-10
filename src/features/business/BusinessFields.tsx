import { Switch, Text, View } from 'react-native';

import { colors } from '@/design/tokens';
import { TextField } from '@/ui/TextField';

import {
  DESCRIPTION_MAX,
  type BusinessProfileErrors,
  type BusinessProfileInput,
} from './validation';

type FieldsProps = {
  value: BusinessProfileInput;
  onChange: (value: BusinessProfileInput) => void;
  errors: BusinessProfileErrors;
};

/** The name field alone: it opens the onboarding and sits on top of the edit form. */
export function NameField({ value, onChange, errors }: FieldsProps) {
  return (
    <TextField
      label="Nombre del comercio"
      value={value.name}
      onChangeText={(name) => onChange({ ...value, name })}
      error={errors.name}
      autoComplete="organization"
      maxLength={80}
    />
  );
}

/** Address, WhatsApp and short description (all optional). */
export function ContactFields({ value, onChange, errors }: FieldsProps) {
  return (
    <>
      <TextField
        label="Dirección"
        hint="Opcional."
        value={value.address}
        onChangeText={(address) => onChange({ ...value, address })}
        error={errors.address}
        autoComplete="street-address"
      />
      <TextField
        label="Teléfono / WhatsApp de contacto"
        hint="Opcional. Lo van a ver tus alumnos."
        value={value.contactPhone}
        onChangeText={(contactPhone) => onChange({ ...value, contactPhone })}
        error={errors.contactPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <TextField
        label="Descripción corta"
        hint={`Opcional. Hasta ${DESCRIPTION_MAX} caracteres.`}
        value={value.description}
        onChangeText={(description) => onChange({ ...value, description })}
        error={errors.description}
        multiline
        maxLength={DESCRIPTION_MAX}
      />
    </>
  );
}

type CancellationFieldProps = { enabled: boolean; onChange: (enabled: boolean) => void };

/** Free plan: cancelling is either allowed up to 24h before (refunding the credit) or not. */
export function CancellationField({ enabled, onChange }: CancellationFieldProps) {
  return (
    <View className="flex-row items-center justify-between gap-4 self-stretch">
      <View className="shrink gap-1">
        <Text className="font-bodyStrong text-body text-ink">Permitir cancelar con 24 h</Text>
        <Text className="font-body text-caption text-inkSoft">
          {enabled
            ? 'Quien cancele hasta 24 h antes recupera su crédito.'
            : 'Las reservas no se pueden cancelar.'}
        </Text>
      </View>
      <Switch
        accessibilityLabel="Permitir cancelar con 24 horas de anticipación"
        value={enabled}
        onValueChange={onChange}
        trackColor={{ true: colors.raspberry }}
      />
    </View>
  );
}
