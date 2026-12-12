import { useEffect, useState } from 'react';

/** Tells the parent whether `draft` differs from its first value (and clears it on unmount). */
export function useReportDirty(draft: object, onDirtyChange?: (dirty: boolean) => void) {
  const [initial] = useState(() => JSON.stringify(draft));
  const dirty = JSON.stringify(draft) !== initial;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
}
