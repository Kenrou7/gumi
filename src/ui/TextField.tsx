import { useId, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type TextFieldProps = Omit<TextInputProps, 'style' | 'className' | 'placeholderTextColor'> & {
  label: string;
  hint?: string;
  error?: string;
  /** To focus the input from outside (e.g. arriving from a link that leads to this field). */
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** Floats pinned under the input, over the hint (e.g. a suggestions dropdown, absolute). */
  belowInput?: ReactNode;
};

export function TextField({
  label,
  hint,
  error,
  onFocus,
  onBlur,
  ref,
  belowInput,
  ...inputProps
}: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const helpId = useId();
  const help = error ?? hint;
  const border = error ? 'border-danger' : focused ? 'border-raspberry' : 'border-outline';

  return (
    // z-10 on both levels: react-native-web gives every View z-index 0 (its own stacking context),
    // so what floats under the input has to win at each level to cover the hint and what follows.
    <View className={`gap-1 self-stretch ${belowInput ? 'z-10' : ''}`}>
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <View className={`self-stretch ${belowInput ? 'z-10' : ''}`}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={help}
          aria-describedby={help ? helpId : undefined}
          aria-invalid={error ? true : undefined}
          placeholderTextColor={colors.inkSoft}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          className={`min-h-field rounded-input border-2 bg-surface px-4 font-body text-body text-ink ${border}`}
          {...inputProps}
        />
        {belowInput}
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
