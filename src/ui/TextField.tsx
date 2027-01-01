import Ionicons from '@expo/vector-icons/Ionicons';
import {
  useCallback,
  useId,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { sizes } from '@/design/tokens';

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
  /** Accessible name of the clear (X) button, e.g. "Borrar dirección". Without it there is no X. */
  clearLabel?: string;
};

export function TextField({
  label,
  hint,
  error,
  onFocus,
  onBlur,
  ref,
  belowInput,
  clearLabel,
  multiline,
  onContentSizeChange,
  ...inputProps
}: TextFieldProps) {
  const colors = useColors();
  const inputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const setRefs = useCallback(
    (node: ComponentRef<typeof TextInput> | null) => {
      inputRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const showClear = clearLabel !== undefined && !!inputProps.value && inputProps.editable !== false;
  const clear = () => {
    inputProps.onChangeText?.('');
    inputRef.current?.focus();
  };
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
          ref={setRefs}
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
          className={`${shape} rounded-input border-2 bg-surface px-4 font-body text-body text-ink ${showClear ? 'pr-12' : ''} ${border}`}
          {...inputProps}
        />
        {showClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            onPress={clear}
            style={{ width: sizes.touch }}
            className="absolute bottom-0 right-0 top-0 items-center justify-center"
            {...({ title: clearLabel } as object)}
          >
            <Ionicons name="close-circle" size={22} color={colors.inkSoft} />
          </Pressable>
        ) : null}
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
