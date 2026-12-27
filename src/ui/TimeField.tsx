import { useId, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { maskTime, spokenTime } from './timeFieldLogic';

type Props = {
  label: string;
  /** "HH:MM" (24 h), or whatever is half written while typing. */
  value: string;
  onChange: (time: string) => void;
  hint?: string;
  error?: string;
};

/**
 * A time of day in 24 h in one small box sized to its content: "1530", "15.30" and "15:30"
 * all become 15:30. Never AM/PM.
 */
export function TimeField({ label, value, onChange, hint, error }: Props) {
  const colors = useColors();
  const helpId = useId();
  const [focused, setFocused] = useState(false);
  const help = error ?? hint;
  const border = error ? 'border-danger' : focused ? 'border-raspberry' : 'border-outline';

  return (
    <View className="gap-1 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityValue={{ text: spokenTime(value) }}
        aria-describedby={help ? helpId : undefined}
        value={value}
        onChangeText={(text) => onChange(maskTime(text))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={5}
        placeholder="--:--"
        placeholderTextColor={colors.inkSoft}
        className={`min-h-field w-numberBoxWide self-start rounded-input border-2 bg-surface px-3 text-center font-body text-body text-ink ${border}`}
      />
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
