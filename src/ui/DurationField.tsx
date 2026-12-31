import { useId } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { minutesFromParts, partsFromMinutes } from './durationLogic';

type Props = {
  label: string;
  /** Minutes as text ("90"), "" when empty. The stored format does not change. */
  value: string;
  onChange: (minutes: string) => void;
  hint?: string;
  error?: string;
};

/**
 * A duration typed as hours + minutes in two small boxes sized to their content
 * ("1 h 15 min"); stored as minutes. Minutes may pass 59: they add up.
 */
export function DurationField({ label, value, onChange, hint, error }: Props) {
  const colors = useColors();
  const helpId = useId();
  const help = error ?? hint;
  const parts = partsFromMinutes(value);
  const border = error ? 'border-danger' : 'border-outline';

  const box = (name: 'horas' | 'minutos', current: string, set: (text: string) => void) => (
    <View className="flex-row items-center gap-2">
      <TextInput
        accessibilityLabel={`${label}: ${name}`}
        aria-describedby={help ? helpId : undefined}
        value={current}
        onChangeText={set}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="0"
        placeholderTextColor={colors.inkSoft}
        className={`min-h-field w-numberBox rounded-input border-2 bg-surface px-2 text-center font-body text-body text-ink ${border}`}
      />
      <Text className="font-body text-body text-ink">{name === 'horas' ? 'h' : 'min'}</Text>
    </View>
  );

  return (
    <View className="gap-1 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View className="flex-row flex-wrap items-center gap-4">
        {box('horas', parts.hours, (hours) => onChange(minutesFromParts(hours, parts.minutes)))}
        {box('minutos', parts.minutes, (minutes) =>
          onChange(minutesFromParts(parts.hours, minutes)),
        )}
      </View>
      {help ? (
        <Text
          nativeID={helpId}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
          className={`font-body text-caption ${error ? 'text-danger' : 'text-inkSoft'}`}
        >
          {help}
        </Text>
      ) : null}
    </View>
  );
}
