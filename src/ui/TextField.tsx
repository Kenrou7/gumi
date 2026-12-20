import { useCallback, useId, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { nextMultilineFieldHeight } from './multilineField';

type OnContentSizeChange = NonNullable<TextInputProps['onContentSizeChange']>;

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
  multiline,
  onContentSizeChange,
  ...inputProps
}: TextFieldProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const helpId = useId();
  const help = error ?? hint;
  const border = error ? 'border-danger' : focused ? 'border-raspberry' : 'border-outline';
  // Multiline: 3 lines tall at least, text from the top-left, same border and side padding.
  const shape = multiline ? 'min-h-fieldMultiline py-3' : 'min-h-field';
  // Native grows the input by itself; the web textarea keeps its height, so it follows the content.
  const [webHeight, setWebHeight] = useState<number>();
  const growsOnWeb = multiline === true && Platform.OS === 'web';
  // Stable on purpose: react-native-web re-measures every time this callback changes identity.
  const handleContentSize = useCallback<OnContentSizeChange>(
    (event) => {
      const contentHeight = event.nativeEvent.contentSize.height;
      if (growsOnWeb) setWebHeight((current) => nextMultilineFieldHeight(current, contentHeight));
      onContentSizeChange?.(event);
    },
    [growsOnWeb, onContentSizeChange],
  );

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
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : undefined}
          onContentSizeChange={handleContentSize}
          style={growsOnWeb && webHeight ? { height: webHeight } : undefined}
          className={`${shape} rounded-input border-2 bg-surface px-4 font-body text-body text-ink ${border}`}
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
