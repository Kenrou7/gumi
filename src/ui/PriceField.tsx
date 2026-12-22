import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type Ref,
} from 'react';
import type { TextInput } from 'react-native';

import { TextField } from './TextField';
import { DEFAULT_MAX_DECIMALS, applyPriceEdit, formatPrice, type Selection } from './priceFormat';

type PriceFieldProps = Omit<
  ComponentProps<typeof TextField>,
  'value' | 'onChangeText' | 'keyboardType' | 'ref'
> & {
  /** Canonical text: digits with an optional comma ("1234,5"); "" when empty. */
  value: string;
  onChangeText: (canonical: string) => void;
  /** Decimals allowed after the comma; 0 for prices stored in whole pesos (the comma is ignored). */
  maxDecimals?: number;
  /** Most digits before the comma; further typing is ignored. */
  maxDigits?: number;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** What both react-native (setSelection) and react-native-web (DOM node) offer to move the caret. */
type CaretTarget = {
  setSelection?: (start: number, end: number) => void;
  setSelectionRange?: (start: number, end: number) => void;
};

/**
 * The one price field of the app: "$" in front, "." for thousands and "," for decimals while
 * typing, numeric keyboard on phones. It reports the canonical text (see `priceFormat`).
 */
export function PriceField({
  value,
  onChangeText,
  maxDecimals = DEFAULT_MAX_DECIMALS,
  maxDigits = 10,
  ref,
  placeholder = '$ 0',
  ...fieldProps
}: PriceFieldProps) {
  const display = formatPrice(value);
  const inputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  // Where the caret goes once the reformatted text is on screen; set by each edit.
  const pendingCaret = useRef<number | null>(null);
  const [edits, setEdits] = useState(0);
  // The caret before the next edit: tells which of several equal digits is being deleted.
  const lastSelection = useRef<Selection | undefined>(undefined);

  const setInputRef = useCallback(
    (node: ComponentRef<typeof TextInput> | null) => {
      inputRef.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Re-formatting moves the text under the caret, so put the caret back where the user was.
  // Imperative on purpose: a controlled `selection` is cleared by the selection event of the edit.
  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    pendingCaret.current = null;
    if (caret === null || !inputRef.current) return;
    const target = inputRef.current as unknown as CaretTarget;
    target.setSelection?.(caret, caret);
    target.setSelectionRange?.(caret, caret);
  }, [edits]);

  function handleChange(raw: string) {
    const edit = applyPriceEdit(display, raw, maxDecimals, lastSelection.current);
    if (edit.canonical.split(',')[0]!.length > maxDigits) return;
    pendingCaret.current = edit.caret < edit.display.length ? edit.caret : null;
    onChangeText(edit.canonical);
    setEdits((count) => count + 1);
  }

  return (
    <TextField
      {...fieldProps}
      ref={setInputRef}
      value={display}
      onChangeText={handleChange}
      placeholder={placeholder}
      onSelectionChange={(event) => {
        lastSelection.current = event.nativeEvent.selection;
        fieldProps.onSelectionChange?.(event);
      }}
      keyboardType={maxDecimals > 0 ? 'decimal-pad' : 'number-pad'}
    />
  );
}
