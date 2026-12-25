import { Switch, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { TextField } from '@/ui/TextField';

import { AddressField } from './AddressField';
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
  const { booker } = useOwnVocabulary();
  return (
    <>
      <AddressField value={value} onChange={onChange} errors={errors} />
      <TextField
        label="Teléfono / WhatsApp de contacto"
        hint={phrase('Opcional. Lo van a ver tus {word}.', booker, 2)}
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
    <SwitchRow
      title="Permitir cancelar con 24 h"
      detail={
        enabled
          ? 'Quien cancele hasta 24 h antes recupera su crédito.'
          : 'Las reservas no se pueden cancelar.'
      }
      accessibilityLabel="Permitir cancelar con 24 horas de anticipación"
      value={enabled}
      onChange={onChange}
    />
  );
}

type ValidationFieldProps = { required: boolean; onChange: (required: boolean) => void };

/** Shops with a secretary: every booking waits for the teacher, even if the student has credits. */
export function RequiresValidationField({ required, onChange }: ValidationFieldProps) {
  return (
    <SwitchRow
      title="Validar cada reserva"
      detail={
        required
          ? 'Cada reserva queda pendiente hasta que la confirmes en Solicitudes.'
          : 'Las reservas con créditos se confirman solas.'
      }
      accessibilityLabel="Validar cada reserva"
      value={required}
      onChange={onChange}
    />
  );
}

type ExploreFieldProps = { listed: boolean; onChange: (listed: boolean) => void };

/** Whether the shop shows up in Explorar. Its link and QR keep working either way. */
export function ExploreVisibilityField({ listed, onChange }: ExploreFieldProps) {
  return (
    <SwitchRow
      title="Aparecer en Explorar"
      detail={
        listed
          ? 'Cualquiera puede encontrar tu comercio y reservar.'
          : 'Solo te encuentran con tu link o QR.'
      }
      accessibilityLabel="Aparecer en Explorar"
      value={listed}
      onChange={onChange}
    />
  );
}

type SwitchRowProps = {
  title: string;
  /** Spells out the current state, so the switch color is never the only cue. */
  detail: string;
  accessibilityLabel: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

export function SwitchRow({ title, detail, accessibilityLabel, value, onChange }: SwitchRowProps) {
  const colors = useColors();
  return (
    <View className="flex-row items-center justify-between gap-4 self-stretch">
      <View className="shrink gap-1">
        <Text className="font-bodyStrong text-body text-ink">{title}</Text>
        <Text className="font-body text-caption text-inkSoft">{detail}</Text>
      </View>
      <Switch
        accessibilityLabel={accessibilityLabel}
        value={value}
        onValueChange={onChange}
        // Off rail uses `outline` (3:1 on surface/canvas, WCAG 1.4.11) so it reads as a switch in both schemes.
        trackColor={{ false: colors.outline, true: colors.raspberry }}
        thumbColor={colors.surface}
      />
    </View>
  );
}
