import { useEffect, useRef, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

/**
 * Focuses the returned input when `requested` turns true (once the field is on screen), then
 * calls `onFocused` so the caller can clear the request. On web, focusing also scrolls to it.
 */
export function useFocusRequest(requested: boolean, onFocused: () => void) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  // No dependency list on purpose: the field mounts only after its section loads, so every
  // render checks whether it is there yet.
  useEffect(() => {
    if (!requested || !ref.current) return;
    ref.current.focus();
    onFocused();
  });
  return ref;
}
