import { useId, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import {
  QUICK_DURATIONS,
  formatDuration,
  isQuickOption,
  minutesFromParts,
  parseMinutes,
  partsFromMinutes,
} from './durationLogic';

type Props = {
  label: string;
  /** Minutes as text ("90"), "" when empty. The stored format does not change. */
  value: string;
  onChange: (minutes: string) => void;
  /** Quick options, in minutes. */
  options?: readonly number[];
  hint?: string;
  error?: string;
};

/** A duration chosen from quick options, or typed as hours + minutes under "Otra". */
export function DurationField({
  label,
  value,
  onChange,
  options = QUICK_DURATIONS,
  hint,
  error,
}: Props) {
  const helpId = useId();
  const help = error ?? hint;
  const [otherOpen, setOtherOpen] = useState(() => value !== '' && !isQuickOption(value, options));
  const quick = isQuickOption(value, options);
  const other = otherOpen || (value !== '' && !quick);
  const total = parseMinutes(value);

  return (
    <View className="gap-2 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        aria-describedby={help ? helpId : undefined}
        className="flex-row flex-wrap gap-2"
      >
        {options.map((minutes) => (
          <Chip
            key={minutes}
            text={formatDuration(minutes)}
            selected={!other && total === minutes}
            onPress={() => {
              setOtherOpen(false);
              onChange(String(minutes));
            }}
          />
        ))}
        <Chip text="Otra" selected={other} onPress={() => setOtherOpen(true)} />
      </View>
      {other ? <OtherFields label={label} value={value} onChange={onChange} /> : null}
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

function Chip({
  text,
  selected,
  onPress,
}: {
  text: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={text}
      accessibilityState={{ checked: selected }}
      // react-native-web doesn't map `checked` to aria-checked on a radio.
      aria-checked={selected}
      onPress={onPress}
      className={`min-h-touch items-center justify-center rounded-pill border-2 px-4 ${
        selected ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface'
      }`}
    >
      <Text className={`font-bodyBold text-small ${selected ? 'text-white' : 'text-ink'}`}>
        {text}
      </Text>
    </Pressable>
  );
}

/** Two small boxes: hours and minutes (minutes may pass 59: they add up). */
function OtherFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (minutes: string) => void;
}) {
  const colors = useColors();
  const parts = partsFromMinutes(value);
  const box = (name: string, current: string, set: (text: string) => void) => (
    <View className="flex-1 flex-row items-center gap-2">
      <TextInput
        accessibilityLabel={`${label}: ${name}`}
        value={current}
        onChangeText={set}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="0"
        placeholderTextColor={colors.inkSoft}
        className="min-h-field flex-1 rounded-input border-2 border-outline bg-surface px-4 text-center font-body text-body text-ink"
      />
      <Text className="font-body text-body text-ink">{name === 'horas' ? 'h' : 'min'}</Text>
    </View>
  );
  return (
    <View className="flex-row items-center gap-4 self-stretch">
      {box('horas', parts.hours, (hours) => onChange(minutesFromParts(hours, parts.minutes)))}
      {box('minutos', parts.minutes, (minutes) => onChange(minutesFromParts(parts.hours, minutes)))}
    </View>
  );
}
