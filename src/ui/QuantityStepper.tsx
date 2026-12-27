import { Pressable, Text, View } from 'react-native';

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

/** − [n] +: a whole number from `min` up to `max`; the value is announced as it changes. */
export function QuantityStepper({
  label,
  value,
  min = 1,
  max,
  step = 1,
  format = String,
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
