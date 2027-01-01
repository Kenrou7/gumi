import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { sizes } from '@/design/tokens';

type QuantityStepperProps = {
  /** Names the number for screen readers ("Cantidad de créditos"). */
  label: string;
  value: number;
  min?: number;
  max: number;
  /** How much each tap adds or removes (1 by default). */
  step?: number;
  /** How the number reads on screen ("15 min"); the plain number by default. */
  format?: (value: number) => string;
  /** The number can also be typed; on blur it snaps to the nearest multiple of `step` inside the limits. */
  typeable?: boolean;
  onChange: (value: number) => void;
};

type StepButtonProps = { symbol: string; label: string; disabled: boolean; onPress: () => void };

/** The round − / + button; the signed credits counter reuses it. */
export function StepButton({ symbol, label, disabled, onPress }: StepButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ width: sizes.touch }}
      className={`min-h-touch items-center justify-center rounded-full bg-raspberrySoft ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <Text className="font-heading text-title text-raspberry">{symbol}</Text>
    </Pressable>
  );
}

/** Nearest multiple of `step` inside [min, max]; null when the text has no number. */
export function snapToStep(text: string, step: number, min: number, max: number): number | null {
  const digits = text.replace(/\D/g, '');
  if (digits === '') return null;
  const snapped = Math.round(Number(digits) / step) * step;
  return Math.min(max, Math.max(min, snapped));
}

type TypedNumberProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
};

/** The centre of a typeable stepper: shows "15 min", turns into a plain number while editing. */
function TypedNumber({ label, value, min, max, step, format, onChange }: TypedNumberProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft !== null) {
      const next = snapToStep(draft, step, min, max);
      if (next !== null) onChange(next);
    }
    setDraft(null);
  }

  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: format(value) }}
      value={draft ?? format(value)}
      onChangeText={(text) => setDraft(text.replace(/\D/g, ''))}
      onBlur={commit}
      onSubmitEditing={commit}
      keyboardType="number-pad"
      selectTextOnFocus
      className="min-h-touch w-numberBoxWide rounded-input border-2 border-outline bg-surface px-2 text-center font-heading text-title text-ink"
    />
  );
}

/** − [n] +: a whole number from `min` up to `max`; the value is announced as it changes. */
export function QuantityStepper({
  label,
  value,
  min = 1,
  max,
  step = 1,
  format = String,
  typeable = false,
  onChange,
}: QuantityStepperProps) {
  return (
    <View className="gap-1 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View className="flex-row items-center gap-3">
        <StepButton
          symbol="−"
          label={`Menos. ${label}`}
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - step))}
        />
        {typeable ? (
          <TypedNumber
            label={label}
            value={value}
            min={min}
            max={max}
            step={step}
            format={format}
            onChange={onChange}
          />
        ) : (
          <Text
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ min, max, now: value, text: format(value) }}
            accessibilityLiveRegion="polite"
            style={{ minWidth: sizes.touch }}
            className="text-center font-heading text-title text-ink"
          >
            {format(value)}
          </Text>
        )}
        <StepButton
          symbol="+"
          label={`Más. ${label}`}
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + step))}
        />
      </View>
    </View>
  );
}
